/**
 * What a game shows, as messages that each say only what changed since the
 * last one. The encoder (server) and the decoder (client) both remember what
 * was sent, so a new client starts with a new pair, and pictures can be left
 * out while a connection is slow.
 *
 *   message: number of the frame, number of the last input the game has seen
 *            [region + 1][word][words][art or register/sprite data], then 0
 *            3D format, optional local pose span, changed meshes, drawing changes
 *            Ghost count, then each Hero’s drawing changes, meshes and textures
 *            the Extras that changed, as JSON; or nothing
 */
import type { SoundMessage } from "@dqix/sound/messages";
import { type ArtIndex, type ArtReader, UnclassifiedArt } from "./art.ts";
import { Reader, Writer } from "./bytes.ts";
import {
  COMMANDS,
  type Command,
  configArgs,
  DRAW_MESSAGE,
  DRAW_WINDOW,
  expandCommands,
  expandedScene,
  MODEL_CONFIG,
} from "./commands.ts";
import { type Ghost, PALETTES, type ProjectedGhost, reproject } from "./ghost.ts";
import { ModelDrawing } from "./model/drawing.ts";
import { MODEL } from "./model.ts";
import type { MovieCue } from "./movies.ts";
import {
  COMMAND_WORDS,
  DRAW_FROM_MEMORY,
  MAX_DRAWING,
  type Movie,
  type Picture,
  REGIONS,
  type Scene,
} from "./picture.ts";
import { expand, posed } from "./pose.ts";

// Only the fixed display controls and sprite attributes carry direct words.
// All palette, tile and texture memory (including Ghosts) needs art references.
const isArt = (address: number) => address >= 0x05000000 && address < 0x07000000;

/** Memory is compared in pieces of so many words. */
const PIECE = 8;
/** 3D command lists that weren't drawn for this many pictures are forgotten, on both sides. */
const KEPT = 600;
const MAX_GHOSTS = 99;

// Zero keeps the current picture. Only negotiated local streams may set
// LOCAL (start and length in compact words) or use sparse argument changes.
const PLANES = 1,
  SIGNED = 2,
  SPARSE = 4,
  LOCAL = 8;

type Extras = {
  // Guests enter one at a time. Null retains a model at the same slot.
  guestModels?: (string | null)[];
  scene?: Scene;
  movie?: MovieCue | null;
  sound?: SoundMessage[];
};

/** A console accumulates writes until a picture is encoded. Only the last
 * reader can rely on a clean page. Older builds have no page table. */
export type VideoWrites = { pages: Uint8Array; reader?: symbol };

/** What the game shows now. The memory is the game's own, whole. */
export type Shown = {
  /** Counts the game's frames, 60 a second. */
  frame: number;
  origins?: Picture["origins"];
  guestModels?: Picture["guestModels"];
  memory: Uint8Array;
  video?: VideoWrites;
  /** The 3D commands, and a number that changes with every new 3D picture. */
  drawing: Uint32Array;
  drawingNumber: number;
  pose?: () => Uint32Array | undefined;
  scene: Scene;
  movie: Movie | null;
};

/** The command lists by address, each with the picture that last drew it. */
class Lists {
  readonly #lists = new Map<number, { bytes: Uint8Array<ArrayBuffer>; drawn: number }>();
  #now = 0;

  get(address: number) {
    return this.#lists.get(address)?.bytes;
  }

  set(address: number, bytes: Uint8Array<ArrayBuffer>) {
    this.#lists.set(address, { bytes, drawn: this.#now });
  }

  /** Call once for each picture, with the addresses that it draws. */
  use(addresses: Iterable<number>) {
    this.#now++;
    for (const address of addresses) {
      const list = this.#lists.get(address);
      if (list) list.drawn = this.#now;
    }
    for (const [address, { drawn }] of this.#lists) if (drawn < this.#now - KEPT) this.#lists.delete(address);
  }

  all(): Map<number, Uint8Array> {
    return new Map([...this.#lists].map(([address, { bytes }]) => [address, bytes]));
  }
}

/** The lists that commands draw: [address, length]. */
function* drawn(drawing: Uint32Array, begin = 0, end = 0, commands?: Command[]): Generator<[number, number]> {
  let expanded = drawing.length;
  if (expanded > MAX_DRAWING) throw new Error("Oversized drawing");
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i++] ?? 0;
    const op = header & 255;
    const kind = op > DRAW_FROM_MEMORY ? COMMANDS[op] : undefined;
    const count = op === (MODEL_CONFIG & 255) ? configArgs(drawing, i - 1) : header >>> 8;
    const expected =
      op === MODEL && !commands ? count : op === DRAW_FROM_MEMORY ? 2 : (kind?.args ?? COMMAND_WORDS[op]);
    if (count !== expected || i + count > drawing.length) throw new Error("Invalid drawing command");
    if ((i <= begin && begin < i + count) || (i <= end && end < i + count))
      throw Error("Local pose splits a command");
    if (kind) {
      const size = kind.size(drawing, i - 1);
      expanded += size - count - 1;
      if (expanded > MAX_DRAWING) throw Error("Oversized drawing");
      commands?.push({ at: i - 1, kind, size });
    }
    if (op === DRAW_FROM_MEMORY) yield [drawing[i] ?? 0, drawing[i + 1] ?? 0];
    i += count;
  }
}

/** Live updates and offline pictures share the same command expansion. */
export function decodeDrawing(raw: Uint32Array, begin = 0, end = 0) {
  const commands: Command[] = [];
  const lists = new Set<number>();
  for (const [address] of drawn(raw, begin, end, commands)) lists.add(address);
  return { drawing: expandCommands(raw, commands), lists, commands };
}

/** A field Ghost is a delta. An inn guest uses the same model format, captured
 * just once before the temporary NPC model and its textures are released. */
export function writeModel(
  out: Writer,
  art: ArtIndex,
  { drawing: full, pose, lists, textures, source }: ProjectedGhost,
  old?: Ghost,
  compact = false,
) {
  for (const [id, size] of drawn(full)) {
    if (!size || lists.get(id)?.length !== size) throw new Error("Invalid Ghost mesh");
  }
  const previous = old?.pose ?? old?.drawing;
  const drawing = pose ?? full;
  if (previous && drawing.length === previous.length && next(drawing, previous, 0) === drawing.length)
    out.number(0);
  else {
    const changes = compare(previous ?? new Uint32Array(), drawing);
    writeChanges(out, changes, compact);
  }
  assets(out, art, lists, old?.lists, true);
  assets(out, art, textures, old?.textures, false, source);
}

/** [key + 1][words][art]. Zero words remove a mesh or texture. Zero key ends the changes. */
function assets(
  out: Writer,
  art: ArtIndex,
  now: Map<number, Uint8Array>,
  old: Map<number, Uint8Array> | undefined,
  mesh: boolean,
  source?: ProjectedGhost["source"],
) {
  for (const [id, bytes] of now) {
    const before = old?.get(id);
    if (before === bytes) continue;
    const words = asWords(bytes);
    if (before?.length === bytes.length && next(words, asWords(before), 0) === words.length) continue;
    out.number(id + 1);
    out.number(words.length);
    const address = source?.addresses.get(id);
    if (mesh) art.meshes.write(out, words);
    else if (source && address !== undefined) art.upload(out, words, address, source.origins);
    else art.write(out, words);
  }
  if (old)
    for (const id of old.keys()) {
      if (now.has(id)) continue;
      out.number(id + 1);
      out.number(0);
    }
  out.number(0);
}

// Discard after the tick. Two viewers may have different baselines after
// joining, changing visibility, swapping slots or missing a picture.
type Encodings = { plain?: Uint8Array; compact?: Uint8Array };
export type ModelDeltas = Map<Ghost, Map<Ghost | undefined, Encodings>>;

/** The server's side: one for each client. */
export class Encoder {
  readonly #art: ArtIndex;
  readonly #out = new Writer();
  readonly #sent = REGIONS.map(([, size]) => new Uint32Array(size / 4));
  readonly #lists = new Lists();
  readonly #active = new Map<number, number>();
  readonly #sparse?: Sparse;
  readonly compact: boolean;
  readonly local: boolean;
  #drawing: Uint32Array = new Uint32Array(0);
  #drawingNumber = -1;
  #ghosts: readonly Ghost[] = [];
  #guestModels: readonly string[] | undefined;
  #extras = "";
  #movie = "";

  #misses = 0;
  readonly #reader = Symbol();
  #video: VideoWrites | undefined;

  constructor(
    art: ArtIndex,
    private readonly onMissingArt?: () => void,
    mode: boolean | "local" = false,
  ) {
    this.#art = art;
    this.compact = !!mode;
    this.local = mode === "local";
    if (this.local) this.#sparse = new Sparse();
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
    ghosts: readonly ProjectedGhost[] = [],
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
    const tracked = video && video === this.#video && video.reader === this.#reader && !this.#misses;
    REGIONS.forEach(([address, size], region) => {
      if (tracked && address >= 0x06000000 && address < 0x07000000) {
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
      for (let from = next(now, sent, 0); from < now.length; ) {
        let end = Math.min(from + PIECE, now.length);
        let to = next(now, sent, end);
        while (to < now.length && to - end <= PIECE) {
          end = Math.min(to + PIECE, now.length);
          to = next(now, sent, end);
        }
        const start = out.length;
        out.number(region + 1);
        out.number(from);
        out.number(end - from);
        const chunk = now.subarray(from, end);
        if (isArt(address)) {
          try {
            this.#art.upload(out, chunk, address + from * 4, shown.origins ?? []);
          } catch (error) {
            // A transient upload can be overwritten next tick. Keep the last
            // verified pixels on both ends and retry from the unchanged delta.
            if (!(error instanceof UnclassifiedArt) || !this.onMissingArt || this.#misses >= 2) throw error;
            out.cut(start);
            if (!missed) this.onMissingArt();
            missed = true;
            from = to;
            continue;
          }
        } else out.data(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        sent.set(now.subarray(from, end), from);
        from = to;
      }
    });
    out.number(0);

    this.#video = video;
    if (video) {
      video.reader = this.#reader;
      video.pages.fill(0);
    }
    this.#misses = missed ? this.#misses + 1 : 0;
    if (drawingNumber === this.#drawingNumber) out.number(0);
    else {
      this.#drawingNumber = drawingNumber;
      const span = scene.hero;
      const pose = this.local && span && "pose" in shown ? shown.pose?.() : undefined;
      const raw = pose && span ? replace(drawing, span[0], span[1], pose) : drawing;
      const patch = this.#sparse?.encode(this.#drawing, raw);
      const format = patch ? SPARSE : this.compact ? SIGNED : PLANES;
      out.number(format | (pose ? LOCAL : 0));
      if (pose && span) {
        out.number(span[0]);
        out.number(pose.length);
      }
      this.#encodeLists("lists" in shown ? shown.lists : shown.memory, drawing, !!patch);
      if (patch) out.data(patch);
      else writeChanges(out, compare(this.#drawing, raw), this.compact);
      this.#drawing = raw === drawing ? drawing.slice() : raw;
    }

    if (ghosts.length > MAX_GHOSTS) throw new Error("Too many field actors");
    // A fallback drawing may be shared by plain and compact streams.
    const mode = this.compact ? "compact" : "plain";
    // Keep the mode in the low bit so a larger crowd can use a second byte.
    out.number(ghosts.length * 2 + Number(this.compact));
    ghosts.forEach((ghost, i) => {
      const previous = this.#ghosts[i];
      if (this.compact) out.number(previous?.pose ? 2 : previous ? 1 : 0);
      if (ghost === previous) {
        // This viewer already received this exact immutable snapshot.
        out.number(0); // drawing
        out.number(0); // meshes
        out.number(0); // textures
        return;
      }
      let models = deltas?.get(ghost);
      const encodings = models?.get(previous);
      const delta = encodings?.[mode];
      if (delta) {
        out.data(delta);
        return;
      }
      const offset = out.length;
      writeModel(out, this.#art, ghost, previous, this.compact);
      if (deltas) {
        if (!models) {
          models = new Map();
          deltas.set(ghost, models);
        }
        models.set(previous, { ...encodings, [mode]: out.bytes.slice(offset) });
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

  /** The lists that are new or not what they were: [address][words][art], then 0. */
  #encodeLists(memory: Uint8Array | Picture["lists"], drawing: Uint32Array, sparse: boolean) {
    // Sparse changes preserve every command header and mesh reference.
    // The bytes behind each address can still change.
    // Opacity and border visibility can increase the expanded size without
    // changing headers. Windows (576/23) and messages (64/3) can exceed fades (54/4).
    if (
      !sparse ||
      drawing.length * 54 > MAX_DRAWING * 4 ||
      (drawing.length * 576 > MAX_DRAWING * 23 &&
        (drawing.includes(DRAW_WINDOW) || drawing.includes(DRAW_MESSAGE)))
    ) {
      this.#active.clear();
      for (const [address, length] of drawn(drawing)) {
        if (address < 0x02000000 || !length || length % 4 || address + length > 0x02400000)
          throw new Error("Invalid drawing address");
        if (!this.#active.has(address)) this.#active.set(address, length);
      }
    }
    for (const [address, length] of this.#active) {
      // Some lists don't start at a word.
      const bytes = memory instanceof Map ? memory.get(address) : memory.subarray(address, address + length);
      if (!bytes || bytes.byteLength !== length) throw new Error("Invalid drawing list");
      const now =
        bytes.byteOffset % 4
          ? new Uint32Array(bytes.slice(0, length).buffer)
          : new Uint32Array(bytes.buffer, bytes.byteOffset, length / 4);
      const sent = this.#lists.get(address);
      if (sent?.length === length && next(now, new Uint32Array(sent.buffer), 0) === now.length) continue;
      this.#out.number(address);
      this.#out.number(now.length);
      this.#art.meshes.write(this.#out, now);
      this.#lists.set(address, new Uint8Array(now.slice().buffer));
    }
    this.#out.number(0);
    this.#lists.use(this.#active.keys());
  }
}

/** What a client learns from a message. */
export type Update = {
  frame: number;
  /** The number of the last input the game had seen. */
  input: number;
  ghosts: Ghost[];
  guests: Ghost[];
  memory: { address: number; data: Uint8Array<ArrayBuffer> }[];
  /** The same array as before while the game has no new 3D picture. */
  drawing: Uint32Array;
  lists: Map<number, Uint8Array>;
  scene: Scene;
  movie: Movie | null;
  sound: SoundMessage[];
};

// Even a plain model can have a compact configuration in its delta history.
type ModelState = { raw: Uint32Array; model: Ghost };

/** The client's side: one for each connection. Every message must go through it, in order. */
export class Decoder {
  readonly #art: ArtReader;
  readonly #lists = new Lists();
  // Keep the compact baseline separate from the exact drawing used by
  // rendering, portraits and Ghost projection.
  #raw = new Uint32Array(0);
  #commands: Command[] = [];
  readonly #models: ModelDrawing;
  #drawing: Uint32Array = new Uint32Array(0);
  #ghosts: ModelState[] = [];
  #projected: Ghost[] = [];
  #camera?: Uint32Array;
  #guests: Ghost[] = [];
  #scene: Scene = { overlays: [], map: "", place: 0 };
  #movie: Movie | null = null;

  constructor(art: ArtReader) {
    this.#art = art;
    this.#models = new ModelDrawing(art);
  }

  decode(message: Uint8Array): Update {
    const from = new Reader(message);
    const frame = from.number();
    const input = from.number();
    const memory: Update["memory"] = [];
    let previousEnd = 0;
    for (let region = from.number(); region; region = from.number()) {
      const bounds = REGIONS[region - 1];
      if (!bounds) throw new Error("Invalid display region");
      const [start, size] = bounds;
      const address = start + from.number() * 4;
      const bytes = from.number() * 4;
      // The encoder visits changed runs once, in ascending address order.
      if (!bytes || address < previousEnd || address + bytes > start + size)
        throw new Error("Invalid display span");
      previousEnd = address + bytes;
      memory.push({
        address,
        data: isArt(start) ? this.#art.read(from, bytes, address) : Uint8Array.from(from.data(bytes)),
      });
    }
    const format = from.number();
    const local = !!(format & LOCAL);
    let begin = 0,
      end = 0;
    if (format) {
      const kind = format & ~LOCAL;
      if (format !== PLANES && kind !== SIGNED && kind !== SPARSE) throw Error("Unknown drawing format");
      begin = local ? from.number() : 0;
      const size = local ? from.number() : 0;
      for (let address = from.number(); address; address = from.number())
        this.#lists.set(address, this.#art.mesh(from, from.number() * 4));
      const raw =
        kind === SPARSE
          ? patch(this.#raw, from)
          : apply(this.#raw, readChanges(from, from.number(), kind === SIGNED));
      this.#raw = raw;
      if (local) {
        if (!size || begin + size > raw.length) throw Error("Invalid local pose span");
        const full = expand(this.#art.rom, raw.subarray(begin, begin + size));
        end = begin + full.length;
        this.#drawing = replace(raw, begin, begin + size, full);
      } else this.#drawing = raw;
      const full = this.#models.expand(this.#drawing, (address, data) => this.#lists.set(address, data));
      const decoded = decodeDrawing(full, begin, end);
      this.#drawing = decoded.drawing;
      this.#commands = decoded.commands;
      this.#lists.use(decoded.lists);
    }
    const previous = this.#ghosts;
    const header = from.number();
    const compact = !!(header & 1);
    const count = header >>> 1;
    if (count > MAX_GHOSTS) throw Error("Too many field actors");
    this.#ghosts = Array.from({ length: count }, (_, i) => {
      const old = previous[i];
      if (compact && from.number() !== (old?.model.pose ? 2 : old ? 1 : 0)) throw Error("Lost pose history");
      return this.#model(from, old, compact);
    });
    const extras: Extras = from.isDone ? {} : JSON.parse(from.text());
    if (extras.guestModels) this.#guests = this.readGuests(extras.guestModels, this.#guests);
    if (extras.scene) this.#scene = extras.scene;
    if (extras.movie !== undefined) this.#movie = extras.movie && this.#art.movies.resolve(extras.movie);
    // Keep source poses for the next delta. Only the displayed copy uses
    // this viewer's camera, which can move even while a Ghost stands still.
    if (local && (this.#scene.hero?.[0] !== begin || this.#scene.hero[1] !== end))
      throw Error("Local pose outside Hero");
    const scene = expandedScene(this.#models.scene(this.#scene), this.#commands);
    const hero = scene.hero;
    if (hero && this.#ghosts.length) {
      const camera = this.#drawing.subarray(...hero);
      this.#projected = this.#ghosts.map((state, i) => {
        const { model } = state;
        const cached = this.#projected[i];
        if (cached && previous[i] === state && this.#camera === this.#drawing) return cached;
        return { ...model, drawing: reproject(camera, model.drawing) };
      });
      this.#camera = this.#drawing;
    } else this.#projected = this.#ghosts.map((s) => s.model);
    return {
      frame,
      input,
      memory,
      drawing: this.#drawing,
      lists: this.#lists.all(),
      ghosts: this.#projected,
      guests: this.#guests,
      scene,
      movie: this.#movie,
      sound: extras.sound ?? [],
    };
  }

  /** A packed picture has all guests. Live changes can retain individual slots. */
  readGuests(packets: readonly (string | null)[], previous: readonly Ghost[] = []) {
    if (!Array.isArray(packets) || packets.length > 30) throw new Error("Invalid inn guest list");
    return packets.map((packet, i) => {
      const old = previous[i];
      if (packet === null && old) return old;
      if (typeof packet !== "string") throw new Error("Missing inn guest model");
      const reader = new Reader(Uint8Array.from(atob(packet), (c) => c.charCodeAt(0)));
      const { model } = this.#model(reader);
      if (!reader.isDone) throw new Error("Invalid inn guest model");
      return model;
    });
  }

  #model(from: Reader, state?: ModelState, allowPose = false): ModelState {
    const old = state?.model;
    const size = from.number();
    const previous = state?.raw ?? new Uint32Array();
    const raw = size ? apply(previous, readChanges(from, size, allowPose)) : previous;
    const lists = this.#assets(from, old?.lists, true);
    const textures = this.#assets(from, old?.textures, false);
    if (state && !size && lists === old?.lists && textures === old.textures) return state;
    const pose = allowPose && posed(raw) ? raw : undefined;
    const full = pose ? expand(this.#art.rom, pose) : raw;
    const commands: Command[] = [];
    for (const [id, bytes] of drawn(full, 0, full.length, commands))
      if (!bytes || lists.get(id)?.length !== bytes) throw new Error("Missing model mesh");
    const drawing = expandCommands(full, commands);
    return { raw, model: { drawing, lists, textures, ...(pose && { pose }) } };
  }

  // Older pictures may still be waiting to be drawn. Never edit their maps.
  #assets(from: Reader, old: Map<number, Uint8Array> | undefined, mesh: boolean) {
    let key = from.number();
    if (!key && old) return old;
    const assets = new Map(old);
    for (; key; key = from.number()) {
      const words = from.number();
      if (!mesh) {
        const offset = key - 1;
        const end = offset < PALETTES ? PALETTES : PALETTES + 6 * 0x4000;
        if (offset >= end || offset + words * 4 > end) throw new Error("Invalid Ghost texture span");
      }
      if (words)
        assets.set(key - 1, mesh ? this.#art.mesh(from, words * 4) : this.#art.read(from, words * 4));
      else assets.delete(key - 1);
    }
    return assets;
  }
}

function asWords(bytes: Uint8Array) {
  if (!bytes.length || bytes.length % 4) throw new Error("Invalid Ghost asset");
  return bytes.byteOffset % 4
    ? new Uint32Array(bytes.slice().buffer)
    : new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
}

function replace(drawing: Uint32Array, begin: number, end: number, part: Uint32Array) {
  const size = drawing.length - (end - begin) + part.length;
  if (begin < 0 || begin >= end || end > drawing.length || size > MAX_DRAWING)
    throw Error("Invalid local pose span");
  const result = new Uint32Array(size);
  result.set(drawing.subarray(0, begin));
  result.set(part, begin);
  result.set(drawing.subarray(end), begin + part.length);
  return result;
}

// When headers and mesh references stay in place, send just the arguments
// that changed. Each record is a positive gap in words from the last header
// (initially -1), a bit per argument, then signed deltas. A zero gap ends it.
// A zero mask copies an earlier changed matrix at the given distance.
class Sparse {
  readonly #out = new Writer();
  readonly #matrices = new Int32Array(512);

  encode(old: Uint32Array, now: Uint32Array) {
    if (!old.length || old.length !== now.length) return;
    const out = this.#out;
    out.clear();
    this.#matrices.fill(-1);
    let last = -1;
    for (let at = 0; at < now.length; ) {
      const head = now[at] ?? 0;
      if (head !== old[at] || (head & 255) === MODEL) return;
      const count = head >>> 8;
      let mask = 0;
      for (let j = 0; j < count; j++) if (now[at + 1 + j] !== old[at + 1 + j]) mask |= 1 << j;
      if (mask) {
        if ((head & 255) === DRAW_FROM_MEMORY) return;
        out.number(at - last);
        last = at;
        const ref = this.#matrix(now, at, count);
        if (ref >= 0) {
          out.number(0);
          out.number(at - ref);
        } else {
          out.number(mask);
          while (mask) {
            const i = at + 32 - Math.clz32(mask & -mask);
            const delta = (now[i] ?? 0) - (old[i] ?? 0);
            out.number((delta << 1) ^ (delta >> 31));
            mask &= mask - 1;
          }
        }
      }
      at += count + 1;
    }
    out.number(0);
    return out.bytes;
  }

  // Cameras and joints repeat across models. A collision only loses a
  // compression opportunity. Always compare the entire candidate.
  #matrix(words: Uint32Array, at: number, count: number) {
    if (count !== 9 && count !== 12 && count !== 16) return -1;
    const key = ((words[at + 1] ?? 0) + 7 * (words[at + 3] ?? 0) + 19 * (words[at + 6] ?? 0)) & 511;
    const ref = this.#matrices[key] ?? -1;
    this.#matrices[key] = at;
    if (ref < 0) return -1;
    for (let i = 0; i <= count; i++) if (words[ref + i] !== words[at + i]) return -1;
    return ref;
  }
}

function patch(previous: Uint32Array, from: Reader) {
  if (!previous.length) throw Error("Missing sparse baseline");
  const words = previous.slice();
  const changed = new Set<number>();
  let at = -1,
    cursor = 0;
  for (let gap = from.number(); gap; gap = from.number()) {
    at += gap;
    if (at >= words.length) throw Error("Invalid sparse offset");
    while (cursor < at) cursor += lengthAt(words, cursor);
    const head = words[at] ?? 0;
    const count = head >>> 8;
    if (cursor !== at || !count || count > 32 || (head & 255) === DRAW_FROM_MEMORY)
      throw Error("Invalid sparse command");
    let mask = from.number();
    if (!mask) {
      const ref = at - from.number();
      if (!changed.has(ref) || words[ref] !== head || (count !== 9 && count !== 12 && count !== 16))
        throw Error("Invalid sparse matrix");
      words.copyWithin(at + 1, ref + 1, ref + count + 1);
    } else {
      if (mask >= 2 ** count) throw Error("Invalid sparse mask");
      while (mask) {
        const i = at + 32 - Math.clz32(mask & -mask);
        const n = from.number();
        words[i] = (words[i] ?? 0) + ((n >>> 1) ^ -(n & 1));
        mask &= mask - 1;
      }
    }
    changed.add(at);
  }
  return words;
}

/** The first piece from `at` on that is different, or the end. */
function next(now: Uint32Array, sent: Uint32Array, at: number): number {
  let i = at;
  // Skip large unchanged spans of video memory with a native byte comparison.
  // Stop on the first changed block and locate the first changed word as usual.
  const block = 4096;
  if (typeof Buffer !== "undefined" && now.length - i >= block && now[i] === sent[i]) {
    while (i + block <= now.length) {
      const current = new Uint8Array(now.buffer, now.byteOffset + 4 * i, 4 * block);
      const previous = new Uint8Array(sent.buffer, sent.byteOffset + 4 * i, 4 * block);
      if (Buffer.compare(current, previous)) break;
      i += block;
    }
  }
  while (i < now.length && now[i] === sent[i]) i++;
  return i < now.length ? Math.max(at, i - (i % PIECE)) : now.length;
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
  let out = new Uint32Array(old.length + changes.length);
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
        out = fit(out, length, at - start);
        out.set(old.subarray(start, at), length);
        length += at - start;
      }
      i++;
      continue;
    }
    const size = lengthAt(changes, i);
    if (i + size > changes.length) throw Error("Truncated drawing command");
    const isAlike = at < old.length && old[at] === head;
    out = fit(out, length, size);
    out[length++] = head;
    for (let k = 1; k < size; k++) out[length++] = (changes[i + k] ?? 0) + (isAlike ? (old[at + k] ?? 0) : 0);
    if (isAlike) at += size;
    i += size;
  }
  return out.slice(0, length);
}

function fit(list: Uint32Array<ArrayBuffer>, length: number, more: number): Uint32Array<ArrayBuffer> {
  if (length + more > MAX_DRAWING) throw Error("Oversized drawing");
  if (length + more <= list.length) return list;
  const bigger = new Uint32Array(Math.max(list.length * 2, length + more));
  bigger.set(list);
  return bigger;
}

// Most differences between successive transforms are small signed values.
// Zigzag encodes these in one or two bytes. Stored inn guests and connections
// without the opt-in still use the original four byte planes.
function writeChanges(out: Writer, changes: Uint32Array, compact: boolean) {
  out.number(changes.length);
  if (!compact) return out.data(inPlanes(changes));
  for (const word of changes) out.number((word << 1) ^ (word >> 31));
}

function readChanges(from: Reader, count: number, compact: boolean) {
  // compare() reserves at most twice the maximum drawing plus two markers.
  if (count > 0x40002) throw Error("Oversized drawing changes");
  if (!compact) return fromPlanes(from.data(count * 4));
  const result = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const n = from.number();
    result[i] = (n >>> 1) ^ -(n & 1);
  }
  return result;
}

function inPlanes(words: Uint32Array): Uint8Array {
  const out = new Uint8Array(words.length * 4);
  for (let i = 0; i < words.length; i++) {
    const word = words[i] ?? 0;
    for (let plane = 0; plane < 4; plane++) out[plane * words.length + i] = word >>> (plane * 8);
  }
  return out;
}

function fromPlanes(bytes: Uint8Array): Uint32Array {
  const out = new Uint32Array(bytes.length / 4);
  for (let i = 0; i < out.length; i++)
    for (let plane = 0; plane < 4; plane++)
      out[i] = ((out[i] ?? 0) | ((bytes[plane * out.length + i] ?? 0) << (plane * 8))) >>> 0;
  return out;
}
