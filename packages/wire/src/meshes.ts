import { view } from "@dqix/rom/rom";
import type { Reader, Writer } from "./bytes.ts";

/** Parts of a BMD0 model that are packed geometry lists. Both dictionaries
 * contain 32-bit offsets. Models are relative to MDL0 and shapes to their dictionary. */
export function* meshes(data: Uint8Array) {
  const v = view(data);
  if (data.length < 20 || v.getUint32(0, true) !== 0x30444d42) return;
  const set = v.getUint32(16, true);
  if (v.getUint32(set, true) !== 0x304c444d) return;
  function* offsets(at: number) {
    const table = at + v.getUint16(at + 6, true);
    if (v.getUint16(table, true) !== 4) throw new Error("Invalid model dictionary");
    for (let i = 0; i < v.getUint8(at + 1); i++) yield v.getUint32(table + 4 + i * 4, true);
  }
  for (const model of offsets(set + 8)) {
    const shapes = set + model + v.getUint32(set + model + 12, true);
    for (const shape of offsets(shapes)) {
      const header = shapes + shape;
      const start = header + v.getUint32(header + 8, true);
      const size = v.getUint32(header + 12, true);
      if (start + size > data.length || start % 4 || size % 4) throw new Error("Invalid model bounds");
      if (size) yield { start, size, flags: v.getUint32(header + 4, true) };
    }
  }
}

/** Mesh commands are packed four to a word. The lighting pass rewrites only
 * RGB555 arguments to COLOR. Everything else must match the player's file. */
function shape(words: Uint32Array, colours: number[]) {
  let hash = 0;
  const mix = (w: number) => {
    hash = Math.imul(hash ^ w, 0x01000193);
  };
  for (let i = 0; i < words.length; ) {
    const packed = words[i++] ?? 0;
    mix(packed);
    for (let shift = 0; shift < 32; shift += 8) {
      const op = (packed >>> shift) & 255;
      if (!op || op === 0x41) continue;
      if (op === 0x20) {
        colours.push(i++);
      } else {
        if (op !== 0x14 && op !== 0x1b && op !== 0x40 && (op < 0x21 || op > 0x27))
          throw new Error("Unknown model command");
        const count = op === 0x1b ? 3 : op === 0x23 ? 2 : 1;
        for (let n = 0; n < count; n++) mix(words[i++] ?? 0);
      }
    }
    if (i > words.length) throw new Error("Incomplete model command");
  }
  return hash;
}

type Mesh = { file: number; member: number; part: number; offset: number; words: Uint32Array };

export class MeshIndex {
  readonly #byShape = new Map<number, Mesh[]>();

  add(file: number, member: number, part: number, data: Uint8Array) {
    for (const { start, size } of meshes(data)) {
      const words = new Uint32Array(data.buffer, data.byteOffset + start, size / 4);
      const hash = shape(words, []);
      const candidates = this.#byShape.get(hash) ?? [];
      candidates.push({ file, member, part, offset: start, words });
      this.#byShape.set(hash, candidates);
    }
  }

  write(out: Writer, words: Uint32Array) {
    const colours: number[] = [];
    const candidates = this.#byShape.get(shape(words, colours));
    let best: Mesh | undefined;
    let changes = Infinity;
    for (const candidate of candidates ?? []) {
      if (candidate.words.length !== words.length) continue;
      let changed = 0;
      let colour = 0;
      for (let i = 0; i < words.length; i++) {
        const isColour = colours[colour] === i;
        if (isColour) colour++;
        if (words[i] === candidate.words[i]) continue;
        if (!isColour || (words[i] ?? 0) > 0x7fff) {
          changed = Infinity;
          break;
        }
        changed++;
      }
      if (changed < changes) {
        best = candidate;
        changes = changed;
        if (!changes) break;
      }
    }
    if (!best) throw new Error("Drawing list is not a recognized ROM mesh");
    out.number(best.file);
    out.number(best.member);
    out.number(best.part);
    out.number(best.offset);
    out.number(changes);
    for (const i of colours)
      if (words[i] !== best.words[i]) {
        out.number(i);
        out.number(words[i] ?? 0);
      }
  }
}

export function readMesh(from: Reader, data: Uint8Array, size: number) {
  const start = from.number();
  if (!size || size % 4 || start % 4 || start + size > data.length) throw new Error("Invalid mesh reference");
  const bytes = new Uint8Array(data.subarray(start, start + size));
  const words = new Uint32Array(bytes.buffer);
  for (let changes = from.number(); changes; changes--) {
    const at = from.number();
    const colour = from.number();
    if (at >= words.length || colour > 0x7fff) throw new Error("Invalid lighting change");
    words[at] = colour;
  }
  return bytes;
}
