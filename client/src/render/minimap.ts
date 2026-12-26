import { type FlatChip, HEIGHT, WIDTH } from "./flat.ts";
import type { Memory } from "./memory.ts";

export const DIAMETER = 120;
export const PLATE_HEIGHT = 16;

/** RGBA pixels for the page. The plate's width depends on the place and language. */
export type MapImage = {
  terrain: Uint32Array<ArrayBuffer>;
  others: { x: number; y: number }[];
  plate: Uint32Array<ArrayBuffer> | null;
};

// The host uses sprite 88. Companions occupy 89–91, visiting Heroes 92–94.
function playerMark(memory: Memory, id: number) {
  const sprite = id === 0 ? 88 : 91 + id;
  const at = (memory.second.half + sprite * 8) >> 1;
  const words = memory.spriteLists.halves;
  const y = words[at] ?? HEIGHT;
  const attr = words[at + 1] ?? WIDTH;
  // Fallen Heroes use a larger coffin sprite with the same map anchor.
  const coffin = words[at + 2] === 0x6141;
  const x = coffin ? attr - 0x4000 : attr;
  if (y >= HEIGHT || x < 0 || x >= WIDTH) return null;
  if (!coffin && words[at + 2] !== 0x4140 + id * 0x1000) return null;
  return { x: x + 4, y: y + 4 };
}

/** The gold line inside the dark rim of the place name, in FlatPicture's six-bit channels. */
function plateWidth(front: Uint32Array) {
  const gold = (x: number) => front[WIDTH + x] === 0x0c2434;
  let right = WIDTH - 1;
  while (right > WIDTH - 16 && !gold(right)) right--;
  let left = right;
  while (left > 0 && gold(left)) left--;
  const width = WIDTH - left;
  return right - left >= 24 && width < 200 ? width : 0;
}

/** Keep the same result while other sprites (party panels, etc.) change around the map. */
export class FieldMap {
  private version = -1;
  private markers = "";
  private image: MapImage | null = null;

  read(chip: FlatChip, memory: Memory, hero = 0): MapImage | null {
    const { picture, mapLayer } = chip;
    if (!picture.isMap || picture.fade === -16) return null;
    const control = memory.second.registers.words[0] ?? 0;
    if (!memory.isOn(memory.second) || !(control & 0x1000) || control & 0x80) return null;
    const mark = playerMark(memory, hero);
    if (!mark) return null;
    // A covered dot can move without changing any composed pixels.
    const others = [];
    let markers = `${mark.x},${mark.y}`;
    for (let id = 0; id < 4; id++) {
      if (id === hero) continue;
      const dot = playerMark(memory, id);
      if (!dot) continue;
      others.push({ x: dot.x - mark.x, y: dot.y - mark.y });
      markers += `;${dot.x},${dot.y}`;
    }
    const moved = markers !== this.markers;
    if (picture.version === this.version && !moved) return this.image;
    this.version = picture.version;
    this.markers = markers;

    const width = plateWidth(picture.front);
    const terrain = this.image?.terrain ?? new Uint32Array(DIAMETER * DIAMETER);
    let plate = this.image?.plate ?? null;
    if (width !== (plate?.length ?? 0) / PLATE_HEIGHT)
      plate = width ? new Uint32Array(width * PLATE_HEIGHT) : null;
    let changed = moved || plate !== this.image?.plate;

    // BG0 alone, without the parchment or any sprites. Expand 5-bit channels by repeating their high bits.
    for (let y = 0, i = 0; y < DIAMETER; y++) {
      const row = mark.y + y - DIAMETER / 2;
      for (let x = 0; x < DIAMETER; x++, i++) {
        const col = mark.x + x - DIAMETER / 2;
        const pixel = col >= 0 && col < WIDTH ? (mapLayer[row * WIDTH + col] ?? 0) : 0;
        const rgb = ((pixel & 31) << 3) | ((pixel & 0x3e0) << 6) | ((pixel & 0x7c00) << 9);
        const rgba = pixel ? (0xff000000 | rgb | ((rgb >>> 5) & 0x070707)) >>> 0 : 0;
        if (terrain[i] !== rgba) changed = true;
        terrain[i] = rgba;
      }
    }
    // The plate includes the game's lettering. In the composed picture each channel already has 6 bits.
    if (plate) {
      for (let y = 0, i = 0; y < PLATE_HEIGHT; y++) {
        for (let x = WIDTH - width; x < WIDTH; x++, i++) {
          const pixel = picture.front[y * WIDTH + x] ?? 0;
          const rgba = (0xff000000 | (pixel << 2) | ((pixel >>> 4) & 0x030303)) >>> 0;
          if (plate[i] !== rgba) changed = true;
          plate[i] = rgba;
        }
      }
    }
    if (changed) this.image = { terrain, plate, others };
    return this.image;
  }
}
