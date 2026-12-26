import { firstEndingAfter, lzOrigin, markRepainted, type Origin } from "@dqix/wire/art";
import { MAX_STAMPS, rectangle, stamp } from "@dqix/wire/tiles";

type Brush = number | { colour: number };

function clip(o: Origin, start: number, end: number, delta = 0): Origin {
  return { ...o, start: start + delta, end: end + delta, offset: o.offset + start - o.start };
}

/** Sorted non-overlapping spans. These are candidates only. Direct writes to
 * a texture can change it, so the encoder must still compare the actual bytes. */
export class Origins {
  ranges: Origin[] = [];
  readonly repainted = new Set<number>();

  *overlapping(start: number, end: number) {
    for (let i = firstEndingAfter(this.ranges, start); ; i++) {
      const span = this.ranges[i];
      if (!span || span.start >= end) return;
      yield span;
    }
  }

  read(start: number, length: number, offset: number, archive = 0) {
    if (length > 0) this.#replace(start, start + length, [{ start, end: start + length, offset, archive }]);
  }

  // The game can reuse the same tile, clear it, or draw over a window
  // edge. Only the encoder can decide whether a recipe still matches.
  paint(
    view: DataView,
    canvas: number,
    x: number,
    y: number,
    brush: Brush,
    width: number,
    height: number,
    textWindow = false,
  ) {
    if (width < 1 || height < 1 || (typeof brush === "number" && width > 16)) return;
    if (textWindow) {
      this.#paint(
        view,
        view.getUint32(canvas + 8, true),
        view.getInt16(canvas + 0xa8, true) * 8,
        view.getInt16(canvas + 0xaa, true) * 8,
        x,
        y,
        brush,
        width,
        height,
      );
      return;
    }
    const pixels = view.getUint32(canvas, true);
    let rect = view.getUint32(canvas + 4, true);
    for (let i = 0; i < view.getUint8(canvas + 8); i++, rect += 12) {
      const start = pixels + view.getInt32(rect, true);
      const left = x - view.getInt16(rect + 4, true),
        top = y - view.getInt16(rect + 6, true);
      const w = view.getInt16(rect + 8, true),
        h = view.getInt16(rect + 10, true);
      this.#paint(view, start, w, h, left, top, brush, width, height);
    }
  }

  #paint(
    view: DataView,
    start: number,
    w: number,
    h: number,
    left: number,
    top: number,
    brush: Brush,
    width: number,
    height: number,
  ) {
    if ((w | h) & 7) return;
    for (let ty = Math.max(0, top & ~7); ty < Math.min(top + height, h); ty += 8)
      for (let tx = Math.max(0, left & ~7); tx < Math.min(left + width, w); tx += 8) {
        const at = start + ((ty >> 3) * (w >> 3) + (tx >> 3)) * 32;
        if (at < 0 || at + 32 > view.byteLength) continue;
        // An opaque rectangle erases every earlier letter under it.
        if (
          typeof brush !== "number" &&
          left <= tx &&
          top <= ty &&
          left + width >= tx + 8 &&
          top + height >= ty + 8
        ) {
          this.mapRow(0, at, 32, (brush.colour & 15) * 17);
          continue;
        }
        const old = this.ranges[firstEndingAfter(this.ranges, at)];
        const previous = old?.start === at && old.end === at + 32 && old.offset === 0 ? old.tile : undefined;
        const fill = view.getUint8(at);
        const plain = new Uint8Array(view.buffer, view.byteOffset + at, 32).every((b) => b === fill);
        // Nameplates and party panels draw on patterned tiles. Retain
        // their original file positions separately from any later clip.
        const base =
          !plain && old && !old.tile && !old.map && old.start <= at && old.end >= at + 32
            ? { archive: old.archive, offset: old.offset + at - old.start }
            : previous?.base;
        if (!plain && !previous && !base) continue;
        const mark =
          typeof brush === "number"
            ? stamp(brush, left - tx, top - ty)
            : rectangle(brush.colour, left - tx, top - ty, width, height);
        // Every stamp either overwrites a pixel or leaves it alone. Its last
        // occurrence supersedes earlier ones, even with other draws between.
        const stamps = !plain && previous ? previous.stamps.filter((s) => s !== mark) : [];
        // Outlined letters can touch a tile with their bounding box alone.
        // Allow a bounded surplus here. ArtIndex removes redundant marks
        // against the ROM glyphs before enforcing the wire limit.
        if (stamps.length >= 2 * MAX_STAMPS) continue;
        stamps.push(mark);
        const tile = {
          fill: plain ? fill : (previous?.fill ?? 0),
          ...(!plain && base ? { base } : {}),
          stamps,
        };
        this.#replace(at, at + 32, [{ start: at, end: at + 32, archive: 0, offset: 0, tile }]);
      }
  }

  decompress(src: number, dst: number, length: number) {
    // A loader can assemble one header with several smaller transfers.
    let at = src;
    let first: Origin | undefined;
    for (const span of this.overlapping(src, src + 4)) {
      first ??= span;
      if (
        span.map ||
        span.tile ||
        span.start > at ||
        span.archive < 0 ||
        span.archive >= 2 ** 28 ||
        span.archive !== first.archive ||
        span.offset - span.start !== first.offset - first.start
      )
        break;
      at = span.end;
      if (at >= src + 4)
        return this.read(dst, length, 0, lzOrigin(first.archive, first.offset + src - first.start));
    }
    this.copy(0, dst, length);
  }

  tileRun(dst: number, tiles: number, run: number, consecutive: boolean) {
    if (!tiles) return;
    const end = dst + tiles * 2;
    this.#replace(dst, end, [{ start: dst, end, archive: 0, offset: 0, map: { run, consecutive } }]);
  }

  mapRow(src: number, dst: number, length: number, base: number) {
    if (!length) return;
    if (!src) {
      this.#replace(dst, dst + length, [
        { start: dst, end: dst + length, offset: 0, archive: 0, map: { fill: base } },
      ]);
      return;
    }
    const original = this.ranges[firstEndingAfter(this.ranges, src)];
    if (!original || original.tile || original.map || original.start > src || original.end < src + length) {
      this.copy(0, dst, length);
      return;
    }
    const row = clip(original, src, src + length, dst - src);
    if (base) row.map = { first: base };
    this.#replace(dst, dst + length, [row]);
  }

  tint(src: number, dst: number, length: number, tint: number, scale = false) {
    if (!length) return;
    // A single face palette combines its base with hair, eyes and skin.
    const spans: Origin[] = [];
    for (const o of this.overlapping(src, src + length)) {
      if (o.map || o.tile) continue;
      const part = clip(o, Math.max(src, o.start), Math.min(src + length, o.end), dst - src);
      part.map = { tint, scale };
      spans.push(part);
    }
    this.#replace(dst, dst + length, spans);
  }

  copy(src: number, dst: number, length: number, palette = 0xffff) {
    if ((src === dst && palette === 0xffff) || !length) return;
    const spans: Origin[] = [];
    // Collect before writing: an overlapping move can overwrite its own source.
    if (src)
      for (let i = firstEndingAfter(this.ranges, src); ; i++) {
        const o = this.ranges[i];
        if (!o || o.start >= src + length) break;
        const part = clip(o, Math.max(src, o.start), Math.min(src + length, o.end), dst - src);
        if (palette !== 0xffff && !part.tile) {
          const index = palette & 15;
          if (!part.map || "palette" in part.map) part.map = { palette: index };
          else if ("run" in part.map) part.map = { ...part.map, run: (part.map.run & 0xfff) | (index << 12) };
          else if ("fill" in part.map)
            part.map = { run: ((part.map.fill * 257) & 0xfff) | (index << 12), consecutive: false };
        }
        spans.push(part);
      }
    this.#replace(dst, dst + length, spans);
  }

  #replace(start: number, end: number, spans: Origin[]) {
    let first = firstEndingAfter(this.ranges, start);
    let last = first;
    while (last < this.ranges.length && (this.ranges[last]?.start ?? end) < end) last++;
    if (last > first) {
      const left = this.ranges[first],
        right = this.ranges[last - 1];
      if (left && left.start < start) spans.unshift(clip(left, left.start, start));
      if (right && right.end > end) spans.push(clip(right, end, right.end));
    }
    // A transfer can replace a letter or sheet without changing the pixels.
    // Repeated DMA of the same tiles is common during menus and battles.
    if (start >= 0x06000000 && start < 0x06800000)
      markRepainted(this.repainted, this.ranges, spans, first, last);
    // Shift the tail only when its position changes. Grow before moving
    // right and shrink after moving left so neither move drops the last span.
    const delta = spans.length - (last - first);
    if (delta > 0) this.ranges.length += delta;
    if (delta) this.ranges.copyWithin(last + delta, last);
    if (delta < 0) this.ranges.length += delta;
    for (const span of spans) this.ranges[first++] = span;
  }
}
