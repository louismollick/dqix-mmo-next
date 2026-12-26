import { firstEndingAfter, UnclassifiedArt } from "@dqix/wire/art";
import { Writer } from "@dqix/wire/bytes";
import { PALETTES } from "@dqix/wire/ghost";
import { type Binding, DISPLAY, select } from "@dqix/wire/textures";
import type { Console } from "./console.ts";

const START = 0x06800000,
  END = 0x06898000;

/** Upload sources can be freed before the first draw. Resolve each one
 * at transfer time and keep only its name, including any palette edits. */
export class TextureSets {
  physical: Binding[] = [];
  #bindings: Binding[] | undefined;
  #display = 0;
  #images = 0;
  #palettes = 0;
  readonly #out = new Writer();

  constructor(private readonly c: Console) {}

  restore(sets: Binding[]) {
    this.physical = sets;
    this.#bindings = undefined;
  }

  clear(dst: number, length: number) {
    if (dst >= END || dst + length <= START) return;
    this.replace(Math.max(dst, START) - START, Math.min(dst + length, END) - START);
  }

  upload(src: number, dst: number, length: number) {
    if (!length) return;
    if (dst < START || dst + length > END || length & 3) throw Error("Invalid texture upload");
    const { memory, origins, models } = this.c;
    const words =
      src & 3
        ? new Uint32Array(memory.slice(src, src + length).buffer)
        : new Uint32Array(memory.buffer, src, length / 4);
    this.#out.clear();
    try {
      models.program.art.upload(this.#out, words, src, origins.ranges);
    } catch (error) {
      // As for 2D and model uploads, a missing source must never interrupt
      // the game. Keep the last verified binding and report the miss.
      if (!(error instanceof UnclassifiedArt)) throw error;
      models.program.missingArt++;
      return;
    }
    this.replace(dst - START, dst + length - START, Buffer.from(this.#out.bytes).toString("base64"));
  }

  private replace(start: number, end: number, name?: string) {
    const sets = this.physical;
    let first = firstEndingAfter(sets, start),
      last = first;
    while ((sets[last]?.start ?? end) < end) last++;
    const left = sets[first],
      right = sets[last - 1];
    if (last === first && !name) return;
    if (last === first + 1 && left?.start === start && left.end === end && !left.offset && left.name === name)
      return;
    const next: Binding[] = [];
    if (left && left.start < start) next.push({ ...left, end: start });
    if (name) next.push({ start, end, offset: 0, size: end - start, name });
    if (right && right.end > end)
      next.push({ ...right, start: end, offset: right.offset + end - right.start });
    sets.splice(first, last - first, ...next);
    this.#bindings = undefined;
  }

  /** Material selectors stay local to the drawing. Only the server sees
   * the physical banks, including when a map load shuffles their order. */
  bindings() {
    const { view, memory } = this.c;
    const images = view.getUint32(0x04000240, true);
    const palettes = view.getUint32(0x04000244, true) & 0xffffff;
    const display = (view.getUint32(0x04000000, true) >>> 16) & 15;
    if (this.#bindings && this.#display === display && this.#images === images && this.#palettes === palettes)
      return this.#bindings;
    this.#display = display;
    this.#images = images;
    this.#palettes = palettes;
    const bindings: Binding[] = [];
    const control = memory.subarray(0x04000240, 0x04000247);
    const add = (slot: number, base: number, size: number) => {
      if (slot >= 0) bindings.push(...select(this.physical, slot, slot + size, base - slot));
    };
    textureSlots(control).forEach((bank, i) => {
      add(bank, i * 0x20000, 0x20000);
    });
    texturePaletteSlots(control).forEach((bank, i) => {
      add(bank, PALETTES + i * 0x4000, 0x4000);
    });
    if ((display & 3) === 2) add((display >> 2) * 0x20000, DISPLAY, 256 * 192 * 2);
    this.#bindings = bindings;
    return bindings;
  }
}

/** Physical offsets of the selected texture banks. Unmapped slots read as zero. */
export function textureSlots(control: Uint8Array) {
  const slots = [-1, -1, -1, -1];
  for (let bank = 0; bank < 4; bank++) {
    const use = control[bank] ?? 0;
    if ((use & 0x87) === 0x83) slots[(use >> 3) & 3] = bank * 0x20000;
  }
  return slots;
}

export function texturePaletteSlots(control: Uint8Array) {
  const slots = [-1, -1, -1, -1, -1, -1];
  if (((control[4] ?? 0) & 0x87) === 0x83) for (let i = 0; i < 4; i++) slots[i] = PALETTES + i * 0x4000;
  for (const bank of [5, 6]) {
    const use = control[bank] ?? 0;
    const place = (use >> 3) & 3;
    if ((use & 0x87) === 0x83) slots[(place & 1) + (place >> 1) * 4] = 0x90000 + (bank - 5) * 0x4000;
  }
  return slots;
}
