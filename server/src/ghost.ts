import type { ArtIndex } from "@dqix/wire/art";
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
import { DRAW_FROM_MEMORY } from "@dqix/wire/picture";
import type { Console } from "./console.ts";
import type { Game } from "./game.ts";
import { motion } from "./motion.ts";
import { readVitals } from "./vitals.ts";

// Nitro3DRenderConfig::SubmitToFifo begins each model with mode 0, projection,
// mode 2, view. Offsets count our expanded command headers as well as arguments.
const VIEW = 22;

export function fieldHero(c: Console, vitals = readVitals(c)) {
  const { game, view, memory } = c;
  const place = view.getUint16(0x020fb3f0, true);
  if (!place || memory[0x02109da4] !== 1 || !game.party_field_ready() || vitals?.battle !== false) return;
  const at = view.getUint32(game.gDrawn.value, true);
  const state = game.DrawnHeroState?.();
  const span = state ?? game.DrawnHero();
  const begin = view.getUint32(span, true);
  const end = view.getUint32(span + 4, true);
  const rawBegin = state ? view.getUint32(span + 8, true) : begin;
  const rawEnd = state ? view.getUint32(span + 12, true) : end;
  if (rawEnd <= rawBegin || rawEnd > view.getUint32(at, true) || end > 0x20000) return;
  const words = new Uint32Array(memory.buffer, at + 4 + 4 * rawBegin, rawEnd - rawBegin);
  // Retained runtimes marked a range without identifying its camera.
  if (
    !state &&
    (words[0] !== 0x110 ||
      words[1] !== 0 ||
      words[2] !== 0x1016 ||
      words[19] !== 0x110 ||
      words[20] !== 2 ||
      words[21] !== 0xc17 ||
      words.length < VIEW + 12)
  )
    return;
  return { place, words, begin, end, rawBegin, rawEnd };
}

// Keep at most one set of immutable assets per console. Motion changes
// frequently but every mesh and texture still has to match its live bytes.
type Assets = Pick<Ghost, "lists" | "textures">;
const previous = new WeakMap<Console, Assets>();

function snapshot(memory: Uint8Array, from: number, size: number, old?: Uint8Array) {
  const bytes = memory.subarray(from, from + size);
  return old && old.length === size && !Buffer.compare(bytes, old) ? old : bytes.slice();
}

/** Copy exactly the spans named by the Hero's materials, even across a
 * bank boundary. Do not send the other console's VRAM or bank registers. */
function materials(memory: Uint8Array, old?: Assets) {
  const control = memory.subarray(0x04000240, 0x04000247);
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
        textures.set(base + at, snapshot(memory, from, span, old?.textures.get(base + at)));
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

type VisibleGhost = ProjectedGhost & { hero: string; place: number };

/** A single tick's models. The viewer-specific visibility check runs before lookup. */
export class FieldModels {
  constructor(private readonly art?: ArtIndex) {}
  private models = new Map<Console, VisibleGhost | undefined>();

  visible(viewer: Console, others: Iterable<Pick<Game, "console" | "hero">>) {
    const target = fieldHero(viewer);
    const ghosts: VisibleGhost[] = [];
    if (!target) return ghosts;
    for (const { console: other, hero } of others) {
      if (viewer === other) continue;
      if (!this.models.has(other)) {
        if (other.view.getUint16(0x020fb3f0, true) !== target.place) continue;
        const source = fieldHero(other);
        const model = source && modelOf(source.words, other, previous.get(other));
        if (source && model) {
          previous.set(other, { lists: model.lists, textures: model.textures });
          // Verify once against the local drawing. Only the Ghost copy
          // replaces mesh addresses with the sequential IDs from modelOf.
          const pose = this.art && motion(other, this.art, source.words);
          if (pose) {
            let id = 0;
            for (let i = 0; i < pose.length; i += 1 + ((pose[i] ?? 0) >>> 8))
              if (pose[i] === (0x200 | DRAW_FROM_MEMORY)) pose[i + 1] = ++id;
            model.pose = pose;
          }
        }
        this.models.set(other, source && model && { ...model, hero, place: source.place });
      }
      const model = this.models.get(other);
      if (model?.place === target.place) ghosts.push(model);
    }
    return ghosts;
  }
}

export function modelOf(source: Uint32Array, other: Console, old?: Assets): ProjectedGhost | undefined {
  const memory = other.memory;
  const drawing = source.slice();
  const lists = new Map<number, Uint8Array>();
  const bank = materials(memory, old);
  let image = 0;
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i] ?? 0;
    const at = i + 1;
    i = at + (header >>> 8);
    if (i > drawing.length) return;
    // The field model sets the image, then the palette, before drawing its mesh.
    if (header === 0x12a) {
      image = drawing[at] ?? 0;
      if (formatOf(image) === 7 && !bank.add(image, 0)) return;
    }
    if (header === 0x12b && !bank.add(image, (drawing[at] ?? 0) & 0x1fff)) return;
    if ((header & 255) === DRAW_FROM_MEMORY) {
      const address = drawing[at] ?? 0,
        length = drawing[at + 1] ?? 0;
      if (
        header !== (0x200 | DRAW_FROM_MEMORY) ||
        address < 0x02000000 ||
        !length ||
        length % 4 ||
        address + length > 0x02400000
      )
        return;
      const id = lists.size + 1;
      lists.set(id, snapshot(memory, address, length, old?.lists.get(id)));
      drawing[at] = id;
    }
  }
  return {
    drawing,
    lists,
    textures: bank.textures,
    source: { addresses: bank.addresses, origins: other.origins.ranges },
  };
}
