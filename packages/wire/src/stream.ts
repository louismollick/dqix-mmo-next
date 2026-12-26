/**
 * What a game shows, as messages that each say only what changed since the
 * last one. The encoder (server) and the decoder (client) both remember what
 * was sent, so a new client starts with a new pair, and pictures can be left
 * out while a connection is slow.
 *
 *   message: number of the frame, number of the last input the game has seen
 *            [region + 1][word][words][art or register/sprite data]
 *            optional named texture changes, then 0
 *            drawing change count + 1 (zero retains the last picture), signed changes
 *            Ghost count, then each Hero’s drawing changes and textures
 *            the Extras that changed, as JSON; or nothing
 */
import type { SoundMessage } from "@dqix/sound/messages";
import {
  type ArtIndex,
  type ArtReader,
  firstEndingAfter,
  markRepainted,
  type Origin,
  type Paint,
  UnclassifiedArt,
} from "./art.ts";
import { Reader, Writer } from "./bytes.ts";
import {
  COMMANDS,
  type Command,
  configArgs,
  expandCommands,
  expandedScene,
  MODEL_CONFIG,
} from "./commands.ts";
import type { Ghost } from "./ghost.ts";
import { type Drawing, ModelResources } from "./model/drawing.ts";
import { MODEL } from "./model.ts";
import type { MovieCue } from "./movies.ts";
import { COMMAND_WORDS, MAX_DRAWING, type Movie, type Picture, REGIONS, type Scene } from "./picture.ts";
import { type Binding, TextureReader, type Textures, writeTextures } from "./textures.ts";

// Only the fixed display controls and sprite attributes carry direct words.
// All palette, tile and texture memory (including Ghosts) needs art references.
const isArt = (address: number) => address >= 0x05000000 && address < 0x07000000;

/** Memory is compared in pieces of so many words. */
const PIECE = 8;
const EMPTY_BINDINGS: readonly Binding[] = [];
const TEXTURE_SETS = 128;

const MAX_GHOSTS = 99;

type Extras = {
  // Guests enter one at a time. Null retains a model at the same slot.
  guestModels?: (string | null)[];
  scene?: Scene;
  movie?: MovieCue | null;
  sound?: SoundMessage[];
};

/** A console accumulates writes until a picture is encoded. Only the last
 * reader can rely on a clean page. Tests can omit tracking to compare all bytes. */
export type VideoWrites = { pages: Uint8Array; repainted?: Set<number>; reader?: symbol };

/** What the game shows now. The memory is the game's own, whole. */
export type Shown = {
  /** Counts the game's frames, 60 a second. */
  frame: number;
  bindings?: readonly Binding[];
  origins?: Picture["origins"];
  guestModels?: Picture["guestModels"];
  memory: Uint8Array;
  video?: VideoWrites;
  /** The 3D commands, and a number that changes with every new 3D picture. */
  drawing: Uint32Array;
  drawingNumber: number;
  scene: Scene;
  movie: Movie | null;
};

function validateDrawing(drawing: Uint32Array, commands?: Command[]) {
  let expanded = drawing.length;
  if (expanded > MAX_DRAWING) throw new Error("Oversized drawing");
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i++] ?? 0;
    const op = header & 255;
    const kind = COMMANDS[op];
    const count = op === (MODEL_CONFIG & 255) ? configArgs(drawing, i - 1) : header >>> 8;
    const expected = op === MODEL ? count : (kind?.args ?? COMMAND_WORDS[op]);
    if (count !== expected || i + count > drawing.length) throw new Error("Invalid drawing command");
    if (kind) {
      const size = kind.size(drawing, i - 1);
      expanded += size - count - 1;
      if (expanded > MAX_DRAWING) throw Error("Oversized drawing");
      commands?.push({ at: i - 1, kind, size });
    }
    i += count;
  }
}

/** Live updates and offline pictures share the same command expansion. */
export function decodeDrawing(raw: Uint32Array) {
  const commands: Command[] = [];
  validateDrawing(raw, commands);
  return { drawing: expandCommands(raw, commands), commands };
}

/** A field Ghost is a delta. An inn guest uses the same model format, captured
 * just once before the temporary NPC model and its textures are released. */
export function writeModel(out: Writer, { drawing, textures }: Ghost, old?: Ghost) {
  validateDrawing(drawing);
  const previous = old?.drawing;
  if (previous && drawing.length === previous.length && next(drawing, previous, 0) === drawing.length)
    out.number(0);
  else {
    const changes = compare(previous ?? new Uint32Array(), drawing);
    out.number(changes.length + 1);
    writeChanges(out, changes);
  }
  writeTextures(out, textures, old?.textures ?? []);
}

// Discard after the tick. Two viewers may have different baselines after
// joining, changing visibility, swapping slots or missing a picture.
export type ModelDeltas = Map<Ghost, Map<Ghost | undefined, Uint8Array>>;

// A sheet can join neighbouring tiles into a printed label. A stamp can
// change the owner of only a few dots. Compare the source at this tile,
// independent of how a later upload split the surrounding ranges.
function paintAt(origins: readonly Origin[], at: number) {
  let key = "";
  for (let i = firstEndingAfter(origins, at); ; i++) {
    const o = origins[i];
    if (!o || o.start >= at + 32) return key;
    if (o.map) continue;
    if (o.tile) {
      const start = Math.max(at, o.start);
      const { fill, base, stamps } = o.tile;
      key += `/${start - at}:${Math.min(at + 32, o.end) - at}:${o.offset + start - o.start}:${fill}:${base?.archive}:${base?.offset}:${stamps}`;
    } else if (o.start <= at && o.end >= at + 32) return `${o.archive}:${o.offset + at - o.start}`;
  }
}

/** The server's side: one for each client. */
export class Encoder {
  readonly #art: ArtIndex;
  readonly #out = new Writer();
  readonly #sent = REGIONS.map(([, size]) => new Uint32Array(size / 4));
  #drawing: Uint32Array = new Uint32Array(0);
  #drawingNumber = -1;
  #ghosts: readonly Ghost[] = [];
  #bindings = EMPTY_BINDINGS;
  #guestModels: readonly string[] | undefined;
  #extras = "";
  #movie = "";

  readonly #reader = Symbol();
  #video: VideoWrites | undefined;
  #origins?: Origin[];
  #retry: number[] = [];

  constructor(
    art: ArtIndex,
    private readonly onMissingArt?: () => void,
  ) {
    this.#art = art;
  }

  /** A guest returned to an earlier drawing counter. Keep the client's delta history. */
  invalidateDrawing() {
    this.#drawingNumber = -1;
  }

  /** A reconnect can start with one silent field view for the menu background.
   * It primes the same delta stream as the live frames, which start at 1. */
  background(picture: Picture) {
    return this.encode({ ...picture, frame: 0, drawingNumber: -2 }, [], 0);
  }

  /** The next message. It is only valid until the one after it is made.
   * Ghosts are immutable snapshots. Keep their order stable for smaller deltas. */
  encode(
    shown: Shown | (Picture & { frame: 0; drawingNumber: -2 }),
    sound: SoundMessage[],
    input: number,
    ghosts: readonly Ghost[] = [],
    deltas?: ModelDeltas,
  ) {
    const { memory, drawing, drawingNumber, scene, movie } = shown;
    const out = this.#out;
    out.clear();
    out.number(shown.frame);
    out.number(input);
    let missed = false;
    const video = "video" in shown ? shown.video : undefined;
    // A restore, a menu background, another reader or a failed upload
    // invalidates this shortcut. Compare against our own baseline in full.
    const tracked = video && video === this.#video && video.reader === this.#reader;
    const dirty = tracked ? video.repainted : undefined;
    const origins = shown.origins ?? [];
    const repaint = this.#retry;
    this.#retry = [];
    if (!dirty || dirty.size) {
      const current = origins.slice(
        firstEndingAfter(origins, 0x06000000),
        firstEndingAfter(origins, 0x067fffff),
      );
      if (this.#origins) {
        const candidates = dirty ?? new Set<number>();
        if (!dirty) markRepainted(candidates, this.#origins, current);
        for (const at of candidates)
          if (paintAt(this.#origins, at) !== paintAt(current, at)) repaint.push(at);
        repaint.sort((a, b) => a - b);
      }
      this.#origins = current;
    }
    let cursor = 0;
    REGIONS.forEach(([address, size], region) => {
      while ((repaint[cursor] ?? Infinity) < address) cursor++;
      const named = (repaint[cursor] ?? Infinity) < address + size;
      if (tracked && !named && address >= 0x06000000 && address < 0x07000000) {
        let page = address >>> 16;
        const stop = (address + size + 65535) >>> 16;
        while (page < stop && video.pages[page] === 0) page++;
        if (page === stop) return;
      }
      const bytes = Array.isArray(memory) ? memory[region] : memory;
      if (!bytes) throw new Error("Missing display region");
      const now = new Uint32Array(
        bytes.buffer,
        bytes.byteOffset + (Array.isArray(memory) ? 0 : address),
        size / 4,
      );
      const sent = this.#sent[region] as Uint32Array;
      const write = (from: number, end: number) => {
        const start = out.length;
        out.number(region + 1);
        out.number(from);
        out.number(end - from);
        const chunk = now.subarray(from, end);
        if (isArt(address)) {
          try {
            this.#art.upload(out, chunk, address + from * 4, shown.origins ?? []);
          } catch (error) {
            if (!(error instanceof UnclassifiedArt) || !this.onMissingArt) throw error;
            out.cut(start);
            // A merged run may span several unrelated tiles. Keep just the
            // unverified tiles at their previous values on both ends.
            if (end - from > PIECE) {
              for (let i = from; i < end; i += PIECE) write(i, Math.min(i + PIECE, end));
            } else {
              // Its name was not sent either. Retry even if the pixels
              // return to their old values before the next picture.
              if (address >= 0x06000000 && address < 0x06800000) this.#retry.push(address + from * 4);
              if (!missed) this.onMissingArt();
              missed = true;
            }
            return;
          }
        } else out.data(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        sent.set(chunk, from);
      };
      const changed = (at: number) => {
        if (!named) return next(now, sent, at);
        while ((repaint[cursor] ?? Infinity) < address + at * 4) cursor++;
        const limit = Math.min(now.length, ((repaint[cursor] ?? Infinity) - address) / 4);
        return next(now, sent, at, limit);
      };
      for (let from = changed(0); from < now.length; ) {
        let end = Math.min(from + PIECE, now.length);
        let to = changed(end);
        while (to < now.length && to - end <= PIECE) {
          end = Math.min(to + PIECE, now.length);
          to = changed(end);
        }
        write(from, end);
        from = to;
      }
    });
    const sets = shown.bindings ?? EMPTY_BINDINGS;
    if (sets !== this.#bindings) {
      out.number(TEXTURE_SETS);
      writeTextures(out, sets, this.#bindings);
      this.#bindings = sets;
    }
    out.number(0);

    this.#video = missed ? undefined : video;
    if (video) {
      video.reader = this.#reader;
      video.pages.fill(0);
      video.repainted?.clear();
    }
    if (drawingNumber === this.#drawingNumber) out.number(0);
    else {
      validateDrawing(drawing);
      this.#drawingNumber = drawingNumber;
      const changes = compare(this.#drawing, drawing);
      out.number(changes.length + 1);
      writeChanges(out, changes);
      this.#drawing = drawing.slice();
    }

    if (ghosts.length > MAX_GHOSTS) throw new Error("Too many field actors");
    out.number(ghosts.length);
    ghosts.forEach((ghost, i) => {
      const previous = this.#ghosts[i];
      if (ghost === previous) {
        // This viewer already received this exact immutable snapshot.
        out.number(0); // drawing
        out.number(0); // textures
        return;
      }
      let models = deltas?.get(ghost);
      const delta = models?.get(previous);
      if (delta) {
        out.data(delta);
        return;
      }
      const offset = out.length;
      writeModel(out, ghost, previous);
      if (deltas) {
        if (!models) {
          models = new Map();
          deltas.set(ghost, models);
        }
        models.set(previous, out.bytes.slice(offset));
      }
    });
    this.#ghosts = ghosts;

    const extras: Extras = {};
    if (shown.guestModels !== this.#guestModels) {
      if (shown.guestModels?.length || this.#guestModels?.length)
        extras.guestModels = (shown.guestModels ?? []).map((packet, i) =>
          packet === this.#guestModels?.[i] ? null : packet,
        );
      this.#guestModels = shown.guestModels;
    }
    const [sceneText, movieText] = [JSON.stringify(scene), JSON.stringify(movie)];
    if (sceneText !== this.#extras) extras.scene = scene;
    if (movieText !== this.#movie) extras.movie = movie && this.#art.movies.cue(movie);
    if (sound.length) extras.sound = sound;
    this.#extras = sceneText;
    this.#movie = movieText;
    if (Object.keys(extras).length) out.text(JSON.stringify(extras));
    return out.bytes;
  }
}

/** What a client learns from a message. */
type Actor = Pick<Ghost, "drawing"> & { textures: Textures };
export type DisplayGhost = Actor & Drawing;
export type Update = {
  frame: number;
  /** The number of the last input the game had seen. */
  input: number;
  models: Drawing["models"];
  textures: Textures;
  ghosts: DisplayGhost[];
  guests: DisplayGhost[];
  memory: { address: number; data: Uint8Array<ArrayBuffer>; paint?: Paint[] }[];
  /** The same array as before while the game has no new 3D picture. */
  drawing: Uint32Array;
  scene: Scene;
  movie: Movie | null;
  sound: SoundMessage[];
};

// A field Hero supplies placement, lighting and models. Substitute only
// the viewer's camera before evaluating the joints and their skin matrices.
function inCamera(raw: Uint32Array, camera: Uint32Array) {
  if (camera[0] !== MODEL_CONFIG || raw[0] !== MODEL_CONFIG) throw Error("Missing field camera");
  const result = raw.slice();
  for (let at = 0; at < raw.length; ) {
    const header = raw[at] ?? 0;
    if (header === MODEL_CONFIG) {
      configArgs(raw, at);
      result.set(camera.subarray(1, 30), at + 1);
    }
    at += (header >>> 8) + 1;
  }
  return result;
}

/** The client's side: one for each connection. Every message must go through it, in order. */
export class Decoder {
  readonly #art: ArtReader;
  // Keep the delta baseline separate from the exact drawing used by
  // rendering, portraits and Ghost projection.
  #raw = new Uint32Array(0);
  #commands: Command[] = [];
  readonly #resources: ModelResources;
  #models: Drawing["models"] = new Map();
  #drawing: Uint32Array = new Uint32Array(0);
  #ghosts: Actor[] = [];
  readonly #reader: TextureReader;
  #textures: Textures = [];
  #projected: DisplayGhost[] = [];
  #camera?: Uint32Array;
  #guests: DisplayGhost[] = [];
  #scene: Scene = { overlays: [], map: "", place: 0 };
  #movie: Movie | null = null;

  constructor(art: ArtReader) {
    this.#art = art;
    this.#resources = new ModelResources(art);
    this.#reader = new TextureReader(art);
  }

  decode(message: Uint8Array): Update {
    const from = new Reader(message);
    const frame = from.number();
    const input = from.number();
    const memory: Update["memory"] = [];
    let previousEnd = 0;
    for (let region = from.number(); region; region = from.number()) {
      if (region === TEXTURE_SETS) {
        this.#textures = this.#reader.read(from, this.#textures, true);
        continue;
      }
      const bounds = REGIONS[region - 1];
      if (!bounds) throw new Error("Invalid display region");
      const [start, size] = bounds;
      const address = start + from.number() * 4;
      const bytes = from.number() * 4;
      // The encoder visits changed runs once, in ascending address order.
      if (!bytes || address < previousEnd || address + bytes > start + size)
        throw new Error("Invalid display span");
      previousEnd = address + bytes;
      const paint: Paint[] = [];
      const data = isArt(start)
        ? this.#art.read(from, bytes, address, paint)
        : Uint8Array.from(from.data(bytes));
      memory.push(paint.length ? { address, data, paint } : { address, data });
    }
    const size = from.number();
    if (size) {
      const raw = apply(this.#raw, readChanges(from, size - 1));
      this.#raw = raw;
      const decoded = decodeDrawing(raw);
      this.#models = this.#resources.resolve(decoded.drawing);
      this.#drawing = decoded.drawing;
      this.#commands = decoded.commands;
    }
    const previous = this.#ghosts;
    const count = from.number();
    if (count > MAX_GHOSTS) throw Error("Too many field actors");
    this.#ghosts = Array.from({ length: count }, (_, i) => this.#model(from, previous[i]));
    const extras: Extras = from.isDone ? {} : JSON.parse(from.text());
    if (extras.guestModels) this.#guests = this.readGuests(extras.guestModels, this.#guests);
    if (extras.scene) this.#scene = extras.scene;
    if (extras.movie !== undefined) this.#movie = extras.movie && this.#art.movies.resolve(extras.movie);
    if (this.#scene.hero) {
      const [begin, end] = this.#scene.hero;
      if (
        !Number.isInteger(begin) ||
        !Number.isInteger(end) ||
        begin < 0 ||
        begin >= end ||
        end > this.#raw.length
      )
        throw Error("Invalid Hero range");
    }
    const scene = expandedScene(this.#scene, this.#commands);
    const camera = this.#scene.hero && this.#raw.subarray(...this.#scene.hero);
    this.#projected = this.#ghosts.map((model, i) => {
      const cached = this.#projected[i];
      if (cached && previous[i] === model && this.#camera === this.#raw) return cached;
      return this.#display(model, camera);
    });
    this.#camera = this.#raw;
    return {
      frame,
      input,
      memory,
      drawing: this.#drawing,
      models: this.#models,
      textures: this.#textures,
      ghosts: this.#projected,
      guests: this.#guests,
      scene,
      movie: this.#movie,
      sound: extras.sound ?? [],
    };
  }

  /** A packed picture has all guests. Live changes can retain individual slots. */
  readGuests(packets: readonly (string | null)[], previous: readonly DisplayGhost[] = []) {
    if (!Array.isArray(packets) || packets.length > 30) throw new Error("Invalid inn guest list");
    return packets.map((packet, i) => {
      const old = previous[i];
      if (packet === null && old) return old;
      if (typeof packet !== "string") throw new Error("Missing inn guest model");
      const reader = new Reader(Uint8Array.from(atob(packet), (c) => c.charCodeAt(0)));
      const model = this.#model(reader);
      if (!reader.isDone) throw new Error("Invalid inn guest model");
      return this.#display(model);
    });
  }

  #model(from: Reader, old?: Actor): Actor {
    const size = from.number();
    const previous = old?.drawing ?? new Uint32Array();
    const drawing = size ? apply(previous, readChanges(from, size - 1)) : previous;
    const textures = this.#reader.read(from, old?.textures);
    if (old && !size && textures === old.textures) return old;
    return { drawing, textures };
  }

  #display(model: Actor, camera?: Uint32Array): DisplayGhost {
    const raw = camera ? inCamera(model.drawing, camera) : model.drawing;
    const { drawing } = decodeDrawing(raw);
    return { ...model, drawing, models: this.#resources.resolve(drawing) };
  }
}

/** The first piece from `at` on that is different, or the end. */
function next(now: Uint32Array, sent: Uint32Array, at: number, limit = now.length): number {
  let i = at;
  // Skip large unchanged spans of video memory with a native byte comparison.
  // Stop on the first changed block and locate the first changed word as usual.
  const block = 4096;
  if (typeof Buffer !== "undefined" && limit - i >= block && now[i] === sent[i]) {
    while (i + block <= limit) {
      const current = new Uint8Array(now.buffer, now.byteOffset + 4 * i, 4 * block);
      const previous = new Uint8Array(sent.buffer, sent.byteOffset + 4 * i, 4 * block);
      if (Buffer.compare(current, previous)) break;
      i += block;
    }
  }
  while (i < limit && now[i] === sent[i]) i++;
  return i < limit ? Math.max(at, i - (i % PIECE)) : limit;
}

// Two 3D pictures after another have nearly the same commands. The changes from one to the next are words:
// commands as they are, but with the arguments minus those of the old command in the same place if that is the
// same kind; and SAME + n for n commands as before, SKIP + n for n commands that are gone.
const SAME = 0xffff0000;
const SKIP = 0xfffe0000;
/** How many commands ahead one that moved is looked for. */
const AHEAD = 40;

const lengthAt = (list: Uint32Array, at: number) => 1 + ((list[at] ?? 0) >>> 8);

function compare(old: Uint32Array, now: Uint32Array): Uint32Array {
  const out = new Uint32Array(now.length * 2 + 2);
  let length = 0;
  let at = 0;
  let same = 0;
  const endSame = () => {
    if (same) out[length++] = SAME + same;
    same = 0;
  };
  for (let i = 0; i < now.length; ) {
    const size = lengthAt(now, i);
    let skipped = 0;
    let found = at;
    for (; skipped < AHEAD && found < old.length; skipped++) {
      let k = 0;
      while (k < size && old[found + k] === now[i + k]) k++;
      if (k === size) break;
      // Prefer a small delta over resynchronizing on a later copy of
      // this command and losing alignment for the rest of the model.
      if (!skipped && old[at] === now[i]) {
        skipped = AHEAD;
        break;
      }
      found += lengthAt(old, found);
    }
    if (skipped < AHEAD && found < old.length) {
      if (skipped) {
        endSame();
        out[length++] = SKIP + skipped;
      }
      if (++same === 0xffff) endSame();
      at = found + size;
    } else {
      endSame();
      const isAlike = at < old.length && old[at] === now[i];
      out[length++] = now[i] ?? 0;
      for (let k = 1; k < size; k++) out[length++] = (now[i + k] ?? 0) - (isAlike ? (old[at + k] ?? 0) : 0);
      if (isAlike) at += size;
    }
    i += size;
  }
  endSame();
  return out.subarray(0, length);
}

function apply(old: Uint32Array, changes: Uint32Array): Uint32Array<ArrayBuffer> {
  // Runs consume old words once, literals consume their own space in changes.
  const out = new Uint32Array(old.length + changes.length);
  let length = 0;
  let at = 0;
  for (let i = 0; i < changes.length; ) {
    const head = changes[i] ?? 0;
    if (head >= SKIP) {
      const start = at;
      for (let left = head & 0xffff; left > 0; left--) {
        if (at >= old.length) throw Error("Invalid drawing run");
        at += lengthAt(old, at);
      }
      if (head >= SAME) {
        if (length + at - start > MAX_DRAWING) throw Error("Oversized drawing");
        out.set(old.subarray(start, at), length);
        length += at - start;
      }
      i++;
      continue;
    }
    const size = lengthAt(changes, i);
    if (i + size > changes.length) throw Error("Truncated drawing command");
    const isAlike = at < old.length && old[at] === head;
    if (length + size > MAX_DRAWING) throw Error("Oversized drawing");
    out[length++] = head;
    for (let k = 1; k < size; k++) out[length++] = (changes[i + k] ?? 0) + (isAlike ? (old[at + k] ?? 0) : 0);
    if (isAlike) at += size;
    i += size;
  }
  return out.slice(0, length);
}

// Zigzag keeps small signed deltas to one or two bytes.
function writeChanges(out: Writer, changes: Uint32Array) {
  for (const word of changes) out.number((word << 1) ^ (word >> 31));
}

function readChanges(from: Reader, count: number) {
  // compare() reserves at most twice the maximum drawing plus two markers.
  if (count > 0x40002) throw Error("Oversized drawing changes");
  const result = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const n = from.number();
    result[i] = (n >>> 1) ^ -(n & 1);
  }
  return result;
}
