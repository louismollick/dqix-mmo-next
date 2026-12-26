import { ArtReader } from "@dqix/wire/art";
import { MODEL_CONFIG } from "@dqix/wire/commands";
import {
  BITS,
  COLOURS,
  formatOf,
  type Ghost,
  heightOf,
  PALETTES,
  type ProjectedGhost,
  texturePaletteSlots,
  textureSlots,
  widthOf,
} from "@dqix/wire/ghost";
import { MODEL, readModel } from "@dqix/wire/model";
import { dictionary } from "@dqix/wire/model/materials";
import { MAX_DRAWING } from "@dqix/wire/picture";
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

type VisibleGhost = ProjectedGhost & { hero: string };
type Capture = {
  spans: [number, Uint8Array][];
  model: VisibleGhost;
};
const previous = new WeakMap<Console, Capture>();
const readers = new WeakMap<Console["models"]["program"], ArtReader>();

type Snapshot = (from: number, size: number, old?: Uint8Array) => Uint8Array;

/** Copy exactly the spans named by the Hero's materials, even across a
 * bank boundary. Do not send the other console's VRAM or bank registers. */
function materials(snapshot: Snapshot, old?: Ghost) {
  const control = snapshot(0x04000240, 7);
  const dots = textureSlots(control);
  const colours = texturePaletteSlots(control);
  const addresses = new Map<number, number>();
  const textures: Ghost["textures"] = new Map();
  function copy(slots: number[], size: number, start: number, length: number, base: number) {
    for (let at = start; at < start + length; ) {
      const bank = slots[Math.floor(at / size)];
      if (bank === undefined || bank < 0) return false;
      const offset = at % size;
      const span = Math.min(start + length - at, size - offset);
      const from = 0x06800000 + bank + offset;
      if ((textures.get(base + at)?.length ?? 0) < span) {
        textures.set(base + at, snapshot(from, span, old?.textures.get(base + at)));
        addresses.set(base + at, from);
      }
      at += span;
    }
    return true;
  }
  function add(image: number, palette: number) {
    const format = formatOf(image);
    // Hero materials use fixed palettes. A compressed 4x4 image would need
    // its block table and individual colour ranges, never a whole palette bank.
    if (format === 5) return false;
    const length = (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3;
    return (
      copy(dots, 0x20000, (image & 0xffff) << 3, length, 0) &&
      copy(colours, 0x4000, palette << (format === 2 ? 3 : 4), (COLOURS[format] ?? 0) * 2, PALETTES)
    );
  }
  return { textures, addresses, add };
}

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
    const { memory, origins } = this.c;
    if (
      old &&
      old.model.hero === hero &&
      old.model.source?.origins === origins.ranges &&
      !Buffer.compare(
        new Uint8Array(words.buffer, words.byteOffset, words.byteLength),
        new Uint8Array(old.model.drawing.buffer, old.model.drawing.byteOffset, old.model.drawing.byteLength),
      ) &&
      old.spans.every(([from, data]) => !Buffer.compare(memory.subarray(from, from + data.length), data))
    ) {
      this.current = old.model;
      return this.current;
    }
    const spans: Capture["spans"] = [];
    const model = modelOf(words, this.c, old?.model, spans);
    if (!model) {
      this.current = null;
      return;
    }
    this.current = { ...model, hero };
    previous.set(this.c, { spans, model: this.current });
    return this.current;
  }
}

/** Discard after each tick. Even unchanged commands can point at new mesh or texture bytes. */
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

export function modelOf(
  source: Uint32Array,
  other: Console,
  old?: Ghost,
  spans?: Capture["spans"],
): ProjectedGhost | undefined {
  const snapshot: Snapshot = (from, size, before) => {
    const bytes = other.memory.subarray(from, from + size);
    const data = before && before.length === size && !Buffer.compare(bytes, before) ? before : bytes.slice();
    spans?.push([from, data]);
    return data;
  };
  const drawing = source.slice();
  const bank = materials(snapshot, old);
  const { program } = other.models;
  let reader = readers.get(program);
  if (!reader) {
    reader = new ArtReader(program.rom);
    readers.set(program, reader);
  }
  // Equipment selects textures in private VRAM. Find those bindings in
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
        if (formatOf(image) && !bank.add(image, d.getUint16(p + 28, true) & 0x1fff)) return;
      }
    }
    at += 1 + (header >>> 8);
  }
  return {
    drawing,
    lists: new Map(),
    textures: bank.textures,
    source: { addresses: bank.addresses, origins: other.origins.ranges },
  };
}
