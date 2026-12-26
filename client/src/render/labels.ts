import type { TextBox } from "../game/reader-text";
import { type Dictionary, dialogue, lookup } from "../language";
import { LABEL_GAP, type ShownLetter } from "./flat.ts";
import type { Polygons } from "./geometry.ts";
import type { Letter, LetterFinder } from "./letters.ts";

// The tile path positions each glyph individually. Joining scripts and
// combining sequences need a whole line from the browser's text shaper.
const separate = (text: string) =>
  /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{P}\p{N}\p{Z}ー]+$/u.test(
    text,
  );

export type DisplayLetter = ShownLetter & { label?: string; width?: number };

/** A row can contain several columns. Match whole labels only. The original
 * ink remains in charge of colour, layering, masking and touch targets. */
export function localize(
  letters: ShownLetter[],
  finder: Pick<LetterFinder, "glyphOf">,
  book: Dictionary,
  names: ReadonlySet<string>,
  boxes?: TextBox[],
): DisplayLetter[] {
  const sorted = letters.slice().sort((a, b) => a.place - b.place || a.y - b.y || a.x - b.x);
  const out: DisplayLetter[] = [];
  // The narration is centred on the whole screen. A translation can
  // have a different number of rows and still share its original fade.
  const source = sorted[0];
  if (
    source?.font === 1 &&
    sorted.every(
      (l) =>
        !l.unmatchedInk &&
        l.place === source.place &&
        l.shown === source.shown &&
        l.isSprite === source.isSprite,
    )
  ) {
    const key = sorted.map((l) => finder.glyphOf(l).text || "\0").join("");
    const boxed = source.y === 126 && source.x <= 16;
    const lines = (boxed ? dialogue(book, key, names) : book.centered.get(key))?.split("\n");
    if (lines && lines.length <= 3 && lines.every((line) => line.length <= 50 && separate(line))) {
      lines.forEach((line, i) => {
        const chars = Array.from(line);
        // A Latin Hero name takes less space than the surrounding full-width text.
        const widths = chars.map((ch) => (/^[\p{Script=Latin}\d ]$/u.test(ch) ? 7 : 12));
        const total = widths.reduce((a, b) => a + b, 0);
        const scale = Math.min(1, (boxed ? 226 : 236) / total);
        let x = boxed ? source.x : 128 - (total * scale) / 2;
        const y = (boxed ? source.y : 96 - 10 * (lines.length - 1)) + i * 20;
        boxes?.push({
          text: line,
          x,
          y,
          w: total * scale,
          h: 12,
          continued: i > 0,
          move: source.isSprite ? "sprite" : "background",
        });
        chars.forEach((label, j) => {
          const step = (widths[j] ?? 12) * scale;
          if (label.trim())
            out.push({
              ...source,
              x: Math.round(x),
              y,
              label,
              width: Math.floor(step),
            });
          x += step;
        });
      });
      return out;
    }
  }
  let i = 0;
  while (i < sorted.length) {
    const start = i;
    const first = sorted[i];
    if (!first) break;
    let end = first.x;
    let key = "";
    while (i < sorted.length) {
      const current = sorted[i];
      if (
        !current ||
        current.y !== first.y ||
        current.place !== first.place ||
        current.isSprite !== first.isSprite ||
        current.x - end >= LABEL_GAP
      )
        break;
      const shape = finder.glyphOf(current);
      if (current.x - end > 2) key += " ";
      key += shape.text || "\0";
      end = current.x + shape.columns.length;
      i++;
    }
    const label = lookup(book.labels, key);
    const chars = label && separate(label) && Array.from(label);
    const width = Math.min(256, end + 4) - first.x;
    const step = chars ? Math.min(11, width / chars.length) : 0;
    if (
      !chars ||
      names.has(key) ||
      step < 3 ||
      first.font !== 0 ||
      sorted.slice(start, i).some((letter) => letter.unmatchedInk || letter.shown !== first.shown)
    ) {
      for (let j = start; j < i; j++) {
        const original = sorted[j];
        if (original) out.push(original);
      }
      continue;
    }
    boxes?.push({
      text: chars.join(""),
      x: first.x,
      y: first.y,
      w: step * chars.length,
      h: 12,
      move: first.isSprite ? "sprite" : "background",
    });
    chars.forEach((value, j) => {
      if (value.trim())
        out.push({ ...first, x: first.x + Math.round(j * step), label: value, width: Math.floor(step) });
    });
  }
  return out;
}

export type Caption = { text: string; width: number; height: number; colour: number };
type Quad = { index: number; text: string; x: number; y: number; end: number; font: number; colour: number };

/** Text in 3D windows is a row of square textured quads. Only replace
 * complete, upright runs. Leave every other model and command untouched. */
export function captions(
  p: Polygons,
  glyphAt: (image: number, palette: number) => Letter | undefined,
  finder: Pick<LetterFinder, "glyphOf">,
  book: Dictionary,
  names: ReadonlySet<string>,
  boxes?: TextBox[],
) {
  const replaced = new Map<number, Caption | null>();
  const rows: Quad[][] = [];
  const missing = new Set<number>();
  for (let i = 0; i < p.count; i++) {
    if (p.meshes[i]) continue;
    const image = p.textures[i] ?? 0;
    if ((image & 0x1ff00000) !== 0x0c900000) continue;
    missing.add(i);
    const palette = p.palettes[i] ?? 0;
    if (palette >= 0x1f00) continue;
    const letter = glyphAt(image, palette);
    if (!letter) continue;
    const [a = 0, b = 0, c = 0, d = 0] = p.corners.subarray(i * 4, i * 4 + 4);
    const viewport = p.viewports[p.places[i] ?? 0];
    if (viewport?.[2] !== 256 || viewport[3] !== 192) continue;
    const xOf = (v: number) =>
      Math.round(128 + (128 * (p.positions[v * 4] ?? 0)) / (p.positions[v * 4 + 3] ?? 0));
    const yOf = (v: number) =>
      Math.round(96 - (96 * (p.positions[v * 4 + 1] ?? 0)) / (p.positions[v * 4 + 3] ?? 0));
    const x = xOf(a),
      y = yOf(a);
    if (
      p.coordinates[2 * a] !== 0 ||
      p.coordinates[2 * a + 1] !== 0 ||
      p.coordinates[2 * b] !== 256 ||
      p.coordinates[2 * b + 1] !== 0 ||
      p.coordinates[2 * c] !== 256 ||
      p.coordinates[2 * c + 1] !== 256 ||
      p.coordinates[2 * d] !== 0 ||
      p.coordinates[2 * d + 1] !== 256 ||
      xOf(b) !== x + 16 ||
      yOf(b) !== y ||
      xOf(c) !== x + 16 ||
      yOf(c) !== y + 16 ||
      xOf(d) !== x ||
      yOf(d) !== y + 16
    )
      continue;
    missing.delete(i);
    const shape = finder.glyphOf(letter);
    const item = {
      index: i,
      x,
      y,
      end: x + letter.x + shape.columns.length,
      font: letter.font,
      text: shape.text || "\0",
      colour: letter.colour,
    };
    const row = rows.at(-1),
      prev = row?.at(-1);
    if (row && prev && prev.index === i - 1 && prev.y === y && x >= prev.x && x - prev.end < LABEL_GAP) {
      if (x + letter.x - prev.end > 2) item.text = ` ${item.text}`;
      row.push(item);
    } else rows.push([item]);
  }
  function replace(parts: Quad[], text: string, width: number, height = 16) {
    const first = parts[0];
    if (!first || !text || width < 4 || width > 256) return;
    if (parts.some((part) => missing.has(part.index - 1) || missing.has(part.index + 1))) return;
    for (const [i, line] of text.split("\n").entries())
      boxes?.push({
        text: line,
        x: first.x + 1,
        y: first.y + i * 20 + 2,
        w: Math.min(width - 2, Array.from(line).length * 12),
        h: 12,
        continued: i > 0,
        move: first.index,
      });
    for (const part of parts) replaced.set(part.index, null);
    replaced.set(first.index, { text, width, height, colour: first.colour });
  }
  const speech: Quad[] = [];
  for (const row of rows) {
    const first = row[0],
      last = row.at(-1);
    if (!first || !last) continue;
    if (first.font === 1 && first.y >= 122 && first.x < 24) {
      speech.push(...row);
      continue;
    }
    const key = row.map((q) => q.text).join("");
    const label = lookup(book.labels, key);
    if (label && !names.has(key) && last.end - first.x >= 3 * Array.from(label).length)
      replace(row, label, last.end - first.x + 1);
  }
  const first = speech[0];
  if (first) {
    const text = dialogue(book, speech.map((q) => q.text).join(""), names);
    if (text) {
      const n = text.split("\n").length;
      const height = 16 + 20 * (n - 1);
      if (first.y + height <= 190) replace(speech, text, 240 - first.x, height);
    }
  }
  return replaced;
}
