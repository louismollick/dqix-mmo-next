import type { Picture } from "./picture.ts";
import type { Binding } from "./textures.ts";

/** Each actor keeps just the named images and colours selected by its materials. */
export type Ghost = Pick<Picture, "drawing"> & {
  textures: readonly Binding[];
};

/** The first 512 KB address texels. Six 16 KB palette slots follow. */
export const PALETTES = 0x80000;

/** TEXIMAGE_PARAM dimensions and layout. */
export const formatOf = (image: number) => (image >> 26) & 7;
export const widthOf = (image: number) => 8 << ((image >> 20) & 7);
export const heightOf = (image: number) => 8 << ((image >> 23) & 7);
export const BITS = [0, 8, 2, 4, 8, 2, 8, 16] as const;
export const COLOURS = [0, 32, 4, 16, 256, 0, 8, 0] as const;
