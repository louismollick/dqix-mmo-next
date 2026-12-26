import type { Picture } from "./picture.ts";

/** One field Hero in the viewer's camera. Lists use local IDs. Only the
 * selected images and colours travel, at logical offsets in a private bank. */
export type Ghost = Pick<Picture, "drawing" | "lists"> & {
  textures: Map<number, Uint8Array>;
};

export type ProjectedGhost = Ghost & {
  /** Encoder only. Physical address for each selected logical texture. */
  source?: { addresses: Map<number, number>; origins: NonNullable<Picture["origins"]> };
};

/** The first 512 KB address texels. Six 16 KB palette slots follow. */
export const PALETTES = 0x80000;

/** TEXIMAGE_PARAM dimensions and layout. */
export const formatOf = (image: number) => (image >> 26) & 7;
export const widthOf = (image: number) => 8 << ((image >> 20) & 7);
export const heightOf = (image: number) => 8 << ((image >> 23) & 7);
export const BITS = [0, 8, 2, 4, 8, 2, 8, 16] as const;
export const COLOURS = [0, 32, 4, 16, 256, 0, 8, 0] as const;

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
