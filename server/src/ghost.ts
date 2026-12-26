import { ArtReader } from "@dqix/wire/art";
import { MODEL_CONFIG } from "@dqix/wire/commands";
import { BITS, COLOURS, formatOf, type Ghost, heightOf, PALETTES, widthOf } from "@dqix/wire/ghost";
import { MODEL, readModel } from "@dqix/wire/model";
import { dictionary } from "@dqix/wire/model/materials";
import { MAX_DRAWING } from "@dqix/wire/picture";
import { type Binding, select } from "@dqix/wire/textures";
import type { Console } from "./console.ts";
import type { Game } from "./game.ts";
import { readVitals } from "./vitals.ts";

export function fieldHero(c: Console, vitals = readVitals(c)) {
  const { game, view, memory } = c;
  const place = view.getUint16(0x020fb3f0, true);
  if (!place || memory[0x02109da4] !== 1 || !game.party_field_ready() || vitals?.battle !== false) return;
  const at = view.getUint32(game.gDrawn.value, true);
  const span = game.DrawnHero();
  const begin = view.getUint32(span, true);
  const end = view.getUint32(span + 4, true);
  if (end <= begin || end > MAX_DRAWING || end > view.getUint32(at, true)) return;
  const words = new Uint32Array(memory.buffer, at + 4 + 4 * begin, end - begin);
  if (words[0] !== MODEL_CONFIG) return;
  return { place, words, begin, end };
}

type VisibleGhost = Ghost & { hero: string };
type Capture = {
  bindings: readonly Binding[];
  model: VisibleGhost;
};
const previous = new WeakMap<Console, Capture>();
const readers = new WeakMap<Console["models"]["program"], ArtReader>();

/** The local picture and every eligible viewer read the same post-movement drawing. */
class Field {
  readonly vitals;
  readonly hero;
  private current?: VisibleGhost | null;

  constructor(private readonly c: Console) {
    this.vitals = readVitals(c);
    this.hero = fieldHero(c, this.vitals);
  }

  ghost(hero: string) {
    if (!this.hero) return;
    if (this.current !== undefined) return this.current ?? undefined;
    const { words } = this.hero;
    const old = previous.get(this.c);
    const bindings = this.c.textures.bindings();
    if (
      old &&
      old.model.hero === hero &&
      old.bindings === bindings &&
      !Buffer.compare(
        new Uint8Array(words.buffer, words.byteOffset, words.byteLength),
        new Uint8Array(old.model.drawing.buffer, old.model.drawing.byteOffset, old.model.drawing.byteLength),
      )
    ) {
      this.current = old.model;
      return this.current;
    }
    const model = modelOf(words, this.c);
    if (!model) {
      this.current = null;
      return;
    }
    this.current = { ...model, hero };
    previous.set(this.c, { bindings, model: this.current });
    return this.current;
  }
}

/** Discard after each tick. Even unchanged commands can refer to new texture bytes. */
export class FieldModels {
  private readonly fields = new Map<Console, Field>();

  get(c: Console) {
    let field = this.fields.get(c);
    if (!field) {
      field = new Field(c);
      this.fields.set(c, field);
    }
    return field;
  }

  visible(viewer: Console, others: Iterable<Pick<Game, "console" | "hero">>) {
    const target = this.get(viewer).hero;
    const ghosts: VisibleGhost[] = [];
    if (!target) return ghosts;
    for (const { console: other, hero } of others) {
      if (viewer === other || other.view.getUint16(0x020fb3f0, true) !== target.place) continue;
      const model = this.get(other).ghost(hero);
      if (model) ghosts.push(model);
    }
    return ghosts;
  }
}

export function modelOf(source: Uint32Array, other: Console): Ghost | undefined {
  const drawing = source.slice();
  const bindings = other.textures.bindings();
  if (!bindings.length) return;
  const needed = new Map<number, number>();
  function include(start: number, length: number) {
    if (length) needed.set(start, Math.max(needed.get(start) ?? 0, start + length));
  }
  const { program } = other.models;
  let reader = readers.get(program);
  if (!reader) {
    reader = new ArtReader(program.rom);
    readers.set(program, reader);
  }
  // Select only the images and colours named by this Hero from
  // the same immutable resource snapshot the browser will use, even if
  // the game has already changed gear or freed the temporary inn model.
  for (let at = 0; at < drawing.length; ) {
    const header = drawing[at] ?? 0;
    if ((header & 255) === MODEL) {
      const handle = drawing[at + 1];
      let data: Uint8Array | undefined;
      readModel(drawing, at, (id, ref) => {
        if (id === handle) data = reader.model(ref);
      });
      if (!data) return;
      const d = new DataView(data.buffer, data.byteOffset, data.byteLength);
      const table = d.getUint32(8, true);
      const offsets = dictionary(d, table + 4, (p) => table + d.getUint32(p, true));
      for (const p of offsets) {
        const image = d.getUint32(p + 20, true);
        const format = formatOf(image);
        if (!format) continue;
        // Hero materials use fixed palettes, never 4x4 blocks.
        if (format === 5) return;
        const palette = d.getUint16(p + 28, true) & 0x1fff;
        include((image & 0xffff) << 3, (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3);
        include(PALETTES + (palette << (format === 2 ? 3 : 4)), (COLOURS[format] ?? 0) * 2);
      }
    }
    at += 1 + (header >>> 8);
  }
  const textures: Binding[] = [];
  let last = 0;
  for (const [from, end] of [...needed].sort(([a], [b]) => a - b)) {
    // Some of the game's palettes stop before their format's last colour, as
    // on body armour 13172. An image must be whole, a palette must have a start.
    const pieces = select(bindings, from, end);
    if (pieces[0]?.start !== from) return;
    let bound = from;
    for (const piece of pieces) {
      if (from < PALETTES && piece.start !== bound) return;
      bound = piece.end;
      if (piece.end > last) textures.push(...select([piece], Math.max(last, piece.start), piece.end));
      last = Math.max(last, piece.end);
    }
    if (from < PALETTES && bound !== end) return;
  }
  return { drawing, textures };
}
