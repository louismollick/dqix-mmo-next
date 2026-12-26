import { BORDER } from "@dqix/wire/tiles";
import { type GameFont, type Glyph, ROWS } from "./fonts.ts";

export type Letter = {
  font: number;
  /** In GameFont.glyphs. */
  glyph: number;
  /** Where its first column with ink is, and its top row (of 12). */
  x: number;
  y: number;
  /** Its colour, as in the picture. */
  colour: number;
  /** If it has an outline, where in the picture one of the outline's dots is (set by `remove`). */
  outlineAt?: number;
};

/** The palette and the name are separate: two fonts or inks can look identical.
 * Keep the brush in the low 13 bits and place the tile-relative origin on screen. */
export const WINDOW = 1 << 30;
export function placeStamp(mark: number, x: number, y: number) {
  if (!mark || mark >>> 24) return 0;
  if (mark & BORDER) return mark & 256 ? 0 : WINDOW | (mark & 255);
  return (mark & 8191) | ((x + ((mark >> 13) & 31)) << 13) | ((y + ((mark >> 18) & 31)) << 22);
}

export class Fonts {
  constructor(readonly faces: readonly GameFont[]) {}

  glyphOf(letter: Letter): Glyph {
    const glyph = this.faces[letter.font]?.glyphs[letter.glyph];
    if (!glyph) throw new Error("no such glyph");
    return glyph;
  }

  /** A glyph can cross tiles and sprites. Only redraw it if its own
   * stamps still own every dot, after clipping, erases and overpainting. */
  letters(marks: Uint32Array, pixels: Uint16Array, width: number, height: number) {
    const seen = new Set<number>();
    const letters: Letter[] = [];
    for (let i = 0; i < marks.length; i++) {
      const mark = marks[i] ?? 0;
      if (!mark || mark >= WINDOW || seen.has(mark)) continue;
      seen.add(mark);
      const glyph = mark & 255,
        font = (mark >> 8) & 1;
      const shape = this.faces[font]?.glyphs[glyph];
      if (!shape?.ink) continue;
      const x = ((mark >> 13) & 511) - 16 + shape.left;
      const y = (mark >> 22) - 16;
      const colour = pixels[i] ?? 0;
      if (!colour || x < 0 || x + shape.columns.length > width) continue;
      const letter = { font, glyph, x, y, colour };
      let count = 0;
      this.eachDot(letter, width, height, (at) => {
        if (marks[at] === mark && pixels[at] === colour) count++;
      });
      if (count === shape.ink) letters.push(letter);
    }
    // Overlapping strokes blend in reading order, independent of the first row with ink.
    return letters.sort((a, b) => a.y - b.y || a.x - b.x);
  }

  /**
   * Takes letters out of a picture: their dots, and those of a shadow or outline right beside them, get the
   * colour next to them. `out` is the picture, a copy of `dots`.
   */
  remove(letters: Letter[], dots: Uint16Array, out: Uint16Array, width: number, height: number) {
    const gone = new Set<number>();
    for (const letter of letters) this.eachDot(letter, width, height, (i) => gone.add(i));
    const ink = new Set(gone);
    for (const letter of letters)
      for (const colour of this.shadowOf(letter, ink, dots, width, height)) {
        let above = 0;
        let below = 0;
        this.eachDot(letter, width, height, (i) => {
          for (const by of [-width - 1, -width, 1 - width, -1, 1, width - 1, width, width + 1]) {
            if (ink.has(i + by) || dots[i + by] !== colour) continue;
            gone.add(i + by);
            if (by === -width) above++;
            if (by === width) below++;
            letter.outlineAt = i + by;
          }
        });
        // a shadow lies only below
        if (above < below * 0.7) delete letter.outlineAt;
      }
    for (const i of [...gone].sort((a, b) => a - b)) {
      // from the left, which is done already; at a picture's left edge from the right
      let from = i - 1;
      if (i % width === 0) for (from = i + 1; gone.has(from) && from % width; from++);
      out[i] = (from > i ? dots : out)[from] ?? 0;
    }
  }

  /** The colour of a letter's shadow or outline: one that its neighbours have and what is around it hasn't. */
  private shadowOf(
    letter: Letter,
    ink: Set<number>,
    dots: Uint16Array,
    width: number,
    height: number,
  ): number[] {
    const near = new Map<number, number>();
    let beside = 0;
    this.eachDot(letter, width, height, (i) => {
      for (const by of [1, width, width + 1]) {
        if (ink.has(i + by)) continue;
        beside++;
        const colour = dots[i + by] ?? 0;
        near.set(colour, (near.get(colour) ?? 0) + 1);
      }
    });
    const { columns } = this.glyphOf(letter);
    // the frame two dots around it is what it stands on
    const around = new Set<number>();
    for (let x = letter.x - 1; x <= letter.x + columns.length; x++)
      for (const y of [letter.y - 1, letter.y + ROWS])
        if (x >= 0 && x < width && y >= 0 && y < height) around.add(dots[y * width + x] ?? 0);
    return [...near].filter(([colour, n]) => colour && n * 2 > beside && !around.has(colour)).map(([c]) => c);
  }

  /** Calls `visit` with the place of each of a letter's dots in a picture. */
  eachDot(letter: Letter, width: number, height: number, visit: (i: number) => void) {
    this.glyphOf(letter).columns.forEach((column, x) => {
      for (let row = 0; row < ROWS; row++)
        if ((column >> row) & 1 && letter.y + row >= 0 && letter.y + row < height && letter.x + x < width)
          visit((letter.y + row) * width + letter.x + x);
    });
  }
}
