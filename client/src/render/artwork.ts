import { type GameFont, type Glyph, ROWS } from "./fonts.ts";
import type { Letter } from "./letters.ts";
import type { Region } from "./memory.ts";

type Piece = { x: number; y: number; at: number; offset: number };
type Shape = Pick<Letter, "font" | "glyph"> & Pick<Glyph, "columns" | "ink" | "text">;
export const ART = 0x80000000;

/** Printed labels have no draw call. Assemble only tiles from one original
 * sheet, before palettes, masking, scroll or other sprites can affect them. */
export class Artwork {
  private readonly cache = new Map<string, Letter[]>();
  private readonly first = new Map<number, Shape[]>();
  private readonly groups = new Map<string, Piece[]>();

  constructor(private readonly fonts: readonly GameFont[]) {
    fonts.forEach(({ glyphs }, font) => {
      glyphs.forEach(({ columns, ink, text }, glyph) => {
        const first = columns[0];
        if (!first || !text) return;
        const shapes = this.first.get(first) ?? [];
        shapes.push({ font, glyph, columns, ink, text });
        this.first.set(first, shapes);
      });
    });
  }

  tile(region: Region, at: number, x: number, y: number) {
    const source = region.art.get(at);
    if (!source || y < -7 || x < -7 || y >= 192 || x >= 256) return;
    const key = source.sheet;
    const group = this.groups.get(key) ?? [];
    group.push({ x, y, at, offset: source.offset });
    this.groups.set(key, group);
  }

  place(region: Region, marks: Uint32Array, width: number, height: number) {
    for (const [sheet, pieces] of this.groups) {
      let left = Infinity,
        top = Infinity,
        right = -Infinity,
        bottom = -Infinity;
      for (const { x, y } of pieces) {
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x + 8);
        bottom = Math.max(bottom, y + 8);
      }
      const w = right - left,
        h = bottom - top;
      const key = `${sheet}:${pieces.map((p) => `${p.x - left},${p.y - top},${p.offset}`).join("/")}`;
      let labels = this.cache.get(key);
      if (!labels) {
        const dots = new Uint8Array(w * h);
        for (const { x, y, at } of pieces.toReversed())
          for (let j = 0; j < 8; j++) {
            const row = region.art.get(at)?.base?.[j] ?? region.words[(at >> 2) + j] ?? 0;
            for (let i = 0; i < 8; i++) {
              const c = (row >>> (4 * i)) & 15;
              if (c) dots[(y - top + j) * w + x - left + i] = c;
            }
          }
        labels = this.printed(dots, w, h);
        // Neighbouring tiles can use different ink indices. A glyph can
        // straddle the join, or lie just below another line of print.
        const inks = new Set(labels.map((l) => l.colour));
        if (labels.length > 1) {
          for (const l of labels)
            this.fonts[l.font]?.glyphs[l.glyph]?.columns.forEach((bits, dx) => {
              for (let dy = 0; dy < ROWS; dy++) if (bits & (1 << dy)) dots[(l.y + dy) * w + l.x + dx] = 0;
            });
          const lines = new Set(labels.map((l) => l.y));
          const extra = this.printed(dots, w, h, lines);
          if (inks.size > 1) {
            for (let i = 0; i < dots.length; i++) if (inks.has(dots[i] ?? 0)) dots[i] = 1;
            extra.push(...this.printed(dots, w, h, lines));
          }
          labels.push(...extra);
        }
        if (this.cache.size >= 256) this.cache.delete(this.cache.keys().next().value ?? "");
        this.cache.set(key, labels);
      }
      if (!labels.length) continue;
      const owners = new Set(pieces.map((p) => p.at));
      for (const label of labels) {
        const x = left + label.x,
          y = top + label.y;
        if (x < 0 || x >= width || y >= height) continue;
        const shape = this.fonts[label.font]?.glyphs[label.glyph];
        if (!shape) continue;
        const mark =
          label.glyph |
          (label.font << 8) |
          (label.colour << 9) |
          ((x - shape.left + 16) << 13) |
          ((y + 16) << 22);
        shape.columns.forEach((column, dx) => {
          for (let dy = 0; dy < ROWS; dy++)
            if (column & (1 << dy) && y + dy >= 0 && y + dy < height && x + dx < width) {
              const i = (y + dy) * width + x + dx;
              const owner = marks[i] ?? 0;
              if (owner & ART && owners.has(owner & ~ART)) marks[i] = mark;
            }
        });
      }
    }
    this.groups.clear();
  }

  /** Match complete, separated glyph columns in the original palette indices.
   * Keep punctuation only on the same baseline as actual letters or digits. */
  private printed(dots: Uint8Array, width: number, height: number, lines?: Set<number>) {
    const result: Letter[] = [];
    const column = (x: number, y: number, c: number) => {
      if (x < 0 || x >= width) return 0;
      let bits = 0;
      for (let j = Math.max(0, -y); j < ROWS && j + y < height; j++)
        if (dots[(y + j) * width + x] === c) bits |= 1 << j;
      return bits;
    };
    const rows = new Map<number, { letter: Letter; shape: Shape }[]>();
    for (let i = 0; i < dots.length; i++) {
      const colour = dots[i],
        x = i % width,
        y = Math.floor(i / width);
      if (!colour || (x && dots[i - 1] === colour) || dots[i - width] === colour) continue;
      for (let top = y - ROWS + 1; top <= y; top++) {
        if (lines && !lines.has(top)) continue;
        const shapes = this.first.get(column(x, top, colour));
        if (!shapes || column(x - 1, top, colour)) continue;
        const shape = shapes.find(
          ({ columns }) =>
            !column(x + columns.length, top, colour) &&
            columns.every((bits, k) => column(x + k, top, colour) === bits),
        );
        if (!shape) continue;
        const key = (top + ROWS) * 16 + colour;
        const line = rows.get(key) ?? [];
        if (line.at(-1)?.letter.x === x) continue;
        line.push({ letter: { font: shape.font, glyph: shape.glyph, x, y: top, colour }, shape });
        rows.set(key, line);
      }
    }
    for (const line of [...rows.values()].sort((a, b) => b.length - a.length)) {
      line.sort((a, b) => a.letter.x - b.letter.x);
      for (let i = 0; i < line.length; ) {
        const start = i;
        let end = line[i]?.letter.x ?? 0,
          sure = 0;
        while (i < line.length) {
          const item = line[i];
          if (!item || item.letter.x - end > 12) break;
          if (item.shape.columns.length > 1 && /[\p{L}\p{N}?]/u.test(item.shape.text)) sure += item.shape.ink;
          end = item.letter.x + item.shape.columns.length;
          i++;
        }
        const symbol = line[start]?.shape.text ?? "";
        const first = line[start]?.letter;
        if (!first) continue;
        let nearby = 0;
        for (let x = Math.max(0, first.x - 2); x < Math.min(end + 2, width); x++)
          for (let y = Math.max(0, first.y); y < Math.min(height, first.y + ROWS); y++)
            if (dots[y * width + x] === first.colour) nearby++;
        if (
          !lines &&
          i - start > 1 &&
          line.slice(start, i).reduce((n, item) => n + item.shape.ink, 0) < nearby * 0.85
        )
          continue;
        if (
          (sure >= 7 &&
            (lines ||
              i - start > 1 ||
              [...rows.values()].some(
                (other) => other !== line && other[0]?.letter.y === first.y && other.length > 1,
              ) ||
              /[0-9?]/.test(symbol))) ||
          symbol === "%"
        )
          for (const item of line.slice(start, i)) result.push(item.letter);
      }
    }
    return result;
  }
}
