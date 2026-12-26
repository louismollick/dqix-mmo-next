/**
 * The DS's 2D chips: backgrounds, sprites, windows and blending, on the CPU.
 *
 * A picture is made in two steps. Each background and the sprites are drawn on their own, 256 x 192, and
 * kept until something they read changes. Then they are put over each other. The 3D picture, which is one of
 * the main chip's backgrounds, isn't known here: the result says for each pixel what lies in front of and
 * behind it, and the graphics card fills it in (see compose.ts).
 */
import { DISPLAY, textureBytes } from "@dqix/wire/textures";
import { ART, Artwork } from "./artwork.ts";
import { ROWS } from "./fonts.ts";
import { type Fonts, type Letter, placeStamp, WINDOW } from "./letters.ts";
import type { Chip, Memory } from "./memory.ts";

export const WIDTH = 256;
export const HEIGHT = 192;
const PIXELS = WIDTH * HEIGHT;

/** A layer's pixels are the DS's 15-bit colours, with this bit where there is something. */
const SOLID = 0x8000;

/** How a pixel of the picture is made of its 2D colours and the 3D picture: the top byte of `front`. */
export const HOW = {
  /** Only 2D: `front`. */
  FLAT: 0,
  /** The 3D is on top: over `back` where it is see-through, `front` where there is none. */
  WORLD: 1,
  /** `front` is blended over the 3D (over `back` where there is none), by the weight in `back`'s top byte. */
  BLENDED: 2,
  /** With WORLD: the 3D is blended by its own alpha; else it is as solid as it says. */
  SEE_THROUGH: 4,
  /** With WORLD: the 3D gets brighter or darker by BLDY. */
  BRIGHTER: 8,
  DARKER: 16,
  /** With BLENDED: the 3D's weight is 16 minus front's, not the register's. */
  OWN_ALPHA: 32,
  /** With BLENDED: where there is no 3D, `front` is solid. */
  OVER_WORLD_ONLY: 64,
} as const;

/** What is on top at a pixel: 0 to 3 a background, then these. */
export const ON_TOP = { SPRITE: 4, BACKDROP: 5, WORLD: 6 } as const;

export const BRUSH = { BORDER: 1, SPRITE_TEXT: 2 } as const;

export const LABEL_GAP = 8;

/** A letter in the finished picture. */
export type ShownLetter = Letter & {
  /** Its colour in the picture, as in `front`. */
  shown: number;
  /** The same for its outline; -1 for none. */
  outline: number;
  /** Weights out of 16. Null means blend only where the 3D is visible. */
  blend?: { own: number; other: number; backdrop: number | null } | undefined;
  /** Where it is in `order`: it shows where that is no less. */
  place: number;
  isSprite: boolean;
  unmatchedInk?: boolean;
};

// A recognised prefix can be followed by a cropped or unknown glyph.
// Look on the same layer after removing all recognised glyphs.
function unmatchedInk(layer: Layer, letter: Letter, fonts: Fonts) {
  const end = letter.x + fonts.glyphOf(letter).columns.length;
  for (let y = Math.max(0, letter.y); y < Math.min(HEIGHT, letter.y + ROWS); y++)
    for (let x = Math.max(0, letter.x - LABEL_GAP); x < Math.min(WIDTH, end + LABEL_GAP); x++)
      if (layer.bare[y * WIDTH + x] === letter.colour) return true;
  return false;
}

/** One 2D chip's picture. Colours have 6 bits a channel: red, green << 8, blue << 16. */
export class FlatPicture {
  readonly front = new Uint32Array(PIXELS);
  readonly back = new Uint32Array(PIXELS);
  /** The letters, if the chip was given fonts, and `front` and `back` without them. */
  letters: ShownLetter[] = [];
  readonly bareFront = new Uint32Array(PIXELS);
  readonly bareBack = new Uint32Array(PIXELS);
  /** How far in front the layer on top is (less is nearer), not counting the 3D; and BEHIND_WORLD if that is over it. */
  readonly order = new Uint8Array(PIXELS);
  /** The layer on top (0 to 6, see ON_TOP), and in bits 4 to 7 the backgrounds that have a pixel here. */
  readonly layers = new Uint8Array(PIXELS);
  /** Visible stamps used by the layout before drawing sharp text. */
  readonly brushes = new Uint8Array(PIXELS);
  /** Whether the 3D picture is one of the layers. */
  hasWorld = false;
  /** Priority of the 3D layer, even at dots where the original glyph was clear. */
  worldPlace = 0;
  /** Whether it is the map the game shows on the top screen, by how that one is set up. */
  isMap = false;
  /** BLDALPHA's second weight and BLDY, of 16: the 3D's part of the blending. */
  worldWeight = 0;
  brightness = 0;
  /** MASTER_BRIGHT: from -16 (black) to 16 (white), applied to the finished picture. */
  fade = 0;
  /** Counts up when the pixels changed. */
  version = 0;
}

/** In FlatPicture.order: the 3D lies over the layer. */
export const BEHIND_WORLD = 0x80;
/** A layer's place in FlatPicture.order: by priority, sprites before backgrounds. */
const placeOf = (priority: number, background: number) => priority * 8 + 1 + background;
const SPRITES = -1;
const LAST = 63;

/** Lines `from` to before `to`. */
type Lines = { from: number; to: number };
const NO_LINES: Lines = { from: HEIGHT, to: 0 };
const ALL_LINES: Lines = { from: 0, to: HEIGHT };
const both = (a: Lines, b: Lines): Lines => ({ from: Math.min(a.from, b.from), to: Math.max(a.to, b.to) });

type Layer = {
  pixels: Uint16Array;
  /** The pixels as they are in the picture. */
  shown: Uint16Array;
  /** The original brush on each dot, projected with this layer. */
  marks: Uint32Array;
  dirty: boolean;
  bare: Uint16Array;
  letters: Letter[];
  key: string;
  drawnAt: number;
};
const newLayer = (): Layer => ({
  pixels: new Uint16Array(PIXELS),
  shown: new Uint16Array(PIXELS),
  bare: new Uint16Array(PIXELS),
  letters: [],
  marks: new Uint32Array(PIXELS),
  dirty: true,
  key: "",
  drawnAt: 0,
});

const SPRITE_WIDTHS = [
  [8, 16, 32, 64],
  [16, 32, 32, 64],
  [8, 8, 16, 32],
] as const;
const SPRITE_HEIGHTS = [
  [8, 16, 32, 64],
  [8, 8, 16, 32],
  [16, 32, 32, 64],
] as const;

/** A sprite pixel's kind, in bits 2 and 3 of its marks (bits 0 and 1: its priority; 4 to 7: its alpha). */
const NORMAL = 4;
const TRANSLUCENT = 8;
const BITMAP = 12;

/** In a pixel while layers are put over each other: which layer it is (as in BLDCNT), and how it blends. */
const LAYER_SHIFT = 16;
const SPRITE = 1 << 20;
const BACKDROP = 1 << 21;
const IS_TRANSLUCENT = 1 << 22;
const IS_BITMAP = 1 << 23;
const ALPHA_SHIFT = 24;
const WORLD = 1 << 30;

const six = (c: number) => ((c & 0x1f) << 1) | ((c & 0x3e0) << 4) | ((c & 0x7c00) << 7);

function mix(a: number, b: number, wa: number, wb: number): number {
  const red = Math.min(63, ((a & 63) * wa + (b & 63) * wb + 8) >> 4);
  const green = Math.min(63, (((a >> 8) & 63) * wa + ((b >> 8) & 63) * wb + 8) >> 4);
  const blue = Math.min(63, (((a >> 16) & 63) * wa + ((b >> 16) & 63) * wb + 8) >> 4);
  return red | (green << 8) | (blue << 16);
}

/** Moves a colour towards white (up) or black, by `by` of 16. */
function brighten(c: number, by: number, up: boolean): number {
  const channel = (v: number) => (up ? v + (((63 - v) * by) >> 4) : v - ((v * by) >> 4));
  return channel(c & 63) | (channel((c >> 8) & 63) << 8) | (channel((c >> 16) & 63) << 16);
}

/** Draws one 2D chip's pictures from memory. Keep one for each chip. */
export class FlatChip {
  readonly picture = new FlatPicture();
  private readonly backgrounds = [newLayer(), newLayer(), newLayer(), newLayer()] as const;
  /** On the field map, BG0 is the terrain before sprites and the paper behind it. */
  readonly mapLayer = this.backgrounds[0].pixels;

  // Letter clipping edits picture.order. Keep the uncut order of cached rows.
  private readonly stackedOrder = new Uint8Array(PIXELS);
  private readonly sprites = newLayer();
  private readonly spriteMarks = new Uint8Array(PIXELS);
  private readonly previousBrushes = new Uint32Array(PIXELS);
  private readonly shownMarks = new Uint8Array(PIXELS);
  private readonly spriteWindow = new Uint8Array(PIXELS);
  private readonly allowed = new Uint8Array(WIDTH);
  private readonly first = new Uint32Array(WIDTH);
  private readonly second = new Uint32Array(WIDTH);
  private readonly third = new Uint32Array(WIDTH);
  private key = "";
  /** What to composite once more without the original letters. */
  private unread: { control: number; kinds: Kind[]; lines: Lines } | undefined;

  private readonly printed;
  constructor(
    private readonly memory: Memory,
    private readonly chip: Chip,
    /** Takes the letters out of the picture, to be drawn sharper; without it they stay as they are. */
    private readonly fonts?: Fonts,
  ) {
    this.printed = fonts && new Artwork(fonts.faces);
  }

  private half(offset: number): number {
    return this.chip.registers.halves[offset >> 1] ?? 0;
  }

  /** Brings the picture up to date. Cheap when nothing it shows changed. */
  draw(): FlatPicture {
    const { memory, chip, picture } = this;
    const control = chip.registers.words[0] ?? 0;
    const fade = this.half(0x6c);
    const strength = Math.min(16, fade & 31);
    picture.isMap = (control & 0x108) === 0x100 && (this.half(8) & 3) === 1;
    picture.fade = fade >> 14 === 1 ? strength : fade >> 14 === 2 ? -strength : 0;

    const mode = (control >> 16) & (chip === memory.main ? 3 : 1);
    const isOn = memory.isOn(chip);
    if (mode !== 1 || !isOn || control & 0x80) {
      picture.hasWorld = false;

      const key = `${mode} ${isOn} ${mode === 2 ? memory.now : 0}`;
      if (key === this.key) return picture;
      this.key = key;
      this.unread = undefined;
      picture.letters = [];
      picture.version++;
      if (mode !== 2) picture.front.fill(mode === 1 && !isOn && chip === memory.main ? 0 : 0x3f3f3f);
      else {
        const bytes = textureBytes(memory.textures, DISPLAY, PIXELS * 2);
        const surface = new Uint16Array(bytes.buffer, bytes.byteOffset, PIXELS);
        for (let i = 0; i < PIXELS; i++) picture.front[i] = six(surface[i] ?? 0);
      }
      picture.layers.fill(ON_TOP.BACKDROP);
      picture.brushes.fill(0);
      return picture;
    }

    const kinds = this.kindsOfBackgrounds(control);
    picture.hasWorld = kinds[0] === "world";
    picture.worldPlace = picture.hasWorld ? placeOf(this.half(8) & 3, 0) : 0;
    picture.worldWeight = Math.min(16, this.half(0x52) >> 8);
    picture.brightness = Math.min(16, this.half(0x54) & 31);
    let lines = NO_LINES;
    kinds.forEach((kind, i) => {
      if (kind === "off" || kind === "world" || !this.updateBackground(i, kind, control)) return;
      const { pixels, shown, marks } = this.backgrounds[i as 0];
      lines = both(lines, changedLines(marks, this.previousBrushes));
      lines = both(lines, takeChanges(pixels, shown));
    });
    if (control & 0x1000 && this.updateSprites(control)) {
      lines = both(lines, changedLines(this.sprites.marks, this.previousBrushes));
      lines = both(lines, takeChanges(this.sprites.pixels, this.sprites.shown));
      lines = both(lines, takeChanges(this.spriteMarks, this.shownMarks));
      if (control & 0x8000) lines = ALL_LINES;
    }
    let key = `${control} ${memory.palettes.halves[chip.half >> 1]}`;
    for (const at of [0x08, 0x0a, 0x0c, 0x0e]) key += ` ${this.half(at) & 3}`;
    for (let at = 0x40; at < 0x56; at += 2) if (at !== 0x4c && at !== 0x4e) key += ` ${this.half(at)}`;
    if (key !== this.key) lines = ALL_LINES;
    if (lines.from < lines.to) {
      this.key = key;
      picture.version++;
      for (let y = lines.from; y < lines.to; y++) this.stack(y, control, kinds, false);
      this.unread = { control, kinds, lines: both(lines, this.unread?.lines ?? NO_LINES) };
    }
    return picture;
  }

  /** Compose sharp text lazily, only for screens that will be shown. */
  prepareLetters(translating = false) {
    const { picture, fonts, spriteMarks, unread } = this;
    if (!fonts || !unread) return;
    this.unread = undefined;
    const { control, kinds, lines } = unread;
    const { front, back, order } = picture;
    order.set(this.stackedOrder);
    const letters: ShownLetter[] = [];
    [...this.backgrounds, this.sprites].forEach((layer, i) => {
      const isSprite = i === 4;
      if (isSprite ? !(control & 0x1000) : kinds[i] === "off" || kinds[i] === "world") return;
      if (layer.dirty) {
        layer.dirty = false;
        layer.letters = fonts.letters(layer.marks, layer.pixels, WIDTH, HEIGHT);
        layer.bare.set(layer.pixels);
        fonts.remove(layer.letters, layer.pixels, layer.bare, WIDTH, HEIGHT);
      }
      for (const letter of layer.letters) {
        let shown = -1;
        let outline = -1;
        let blend: ShownLetter["blend"];
        let place = isSprite ? -1 : placeOf(this.half(8 + i * 2) & 3, i);
        const hidden: number[] = [];
        fonts.eachDot(letter, WIDTH, HEIGHT, (o) => {
          if (place < 0) place = placeOf((spriteMarks[o] ?? 0) & 3, SPRITES);
          const on = order[o] ?? 0;
          if ((on & 63) > place) hidden.push(o);
          if ((on & 63) !== place || shown >= 0) return;
          const how = (front[o] ?? 0) >>> 24;
          const from = on & BEHIND_WORLD ? back : front;
          shown = (from[o] ?? 0) & 0xffffff;
          if (letter.outlineAt !== undefined) outline = (from[letter.outlineAt] ?? 0) & 0xffffff;
          if (!(on & BEHIND_WORLD) && how & HOW.BLENDED) {
            const behind = back[o] ?? 0;
            const own = behind >>> 24;
            blend = {
              own,
              other: how & HOW.OWN_ALPHA ? 16 - own : picture.worldWeight,
              backdrop: how & HOW.OVER_WORLD_ONLY ? null : behind & 0xffffff,
            };
          }
        });
        if (shown < 0) continue;
        // something below shows at one of its dots: the DS's windows cut it off there
        for (const o of hidden) order[o] = (order[o] ?? 0) & BEHIND_WORLD;
        letters.push({
          ...letter,
          shown,
          outline,
          blend,
          place,
          isSprite,
          unmatchedInk: translating && unmatchedInk(layer, letter, fonts),
        });
      }
    });
    picture.letters = letters;
    const hasLetters = new Uint8Array(HEIGHT);
    // with a line for their outlines
    for (const { y } of letters) hasLetters.fill(1, Math.max(0, y - 1), y + ROWS + 1);
    // a letter that is new or gone is on more lines than what changed of it
    for (let y = Math.max(0, lines.from - ROWS); y < Math.min(HEIGHT, lines.to + ROWS); y++) {
      if (hasLetters[y]) this.stack(y, control, kinds, true);
      else picture.bareFront.set(front.subarray(y * WIDTH, (y + 1) * WIDTH), y * WIDTH);
      if (!hasLetters[y]) picture.bareBack.set(back.subarray(y * WIDTH, (y + 1) * WIDTH), y * WIDTH);
    }
  }

  /** What each background is, from the chip's mode. */
  private kindsOfBackgrounds(control: number): Kind[] {
    const mode = control & 7;
    const hasWorld = this.chip === this.memory.main && (control & 8) !== 0;
    const kinds: Kind[] = [
      hasWorld ? "world" : "text",
      "text",
      mode === 2 || mode === 4 ? "turned" : mode === 5 ? "extended" : mode === 6 ? "large" : "text",
      mode === 0 ? "text" : mode <= 2 ? "turned" : "extended",
    ];
    if (mode === 6) kinds[1] = kinds[3] = "off";
    if (mode === 7) kinds[2] = kinds[3] = "off";
    return kinds.map((kind, i) => ((control >> (8 + i)) & 1 ? kind : "off"));
  }

  private updateBackground(index: number, kind: Exclude<Kind, "off" | "world">, control: number): boolean {
    const { memory, chip } = this;
    const layer = this.backgrounds[index as 0];
    const setup = this.half(8 + index * 2);
    const isMain = chip === memory.main;
    const base = kind === "large" || (kind === "extended" && setup & 0x80) ? 0 : isMain ? 1 : 0;
    const tiles = ((setup >> 2) & 15) * 0x4000 + base * ((control >> 24) & 7) * 0x10000;
    const map = ((setup >> 8) & 31) * 0x800 + base * ((control >> 27) & 7) * 0x10000;
    const slot = index < 2 && setup & 0x2000 ? index + 2 : index;
    const usesExtended = kind === "text" ? setup & 0x80 : kind === "extended" && !(setup & 0x80);
    const extended = control & 0x40000000 && usesExtended ? memory.extendedBackgroundPalette(chip, slot) : -2;

    let key = `${kind} ${setup} ${tiles} ${map} ${extended} ${setup & 0x40 ? this.half(0x4c) & 0xff : 0}`;
    if (kind === "text") key += ` ${this.half(0x10 + index * 4) & 511} ${this.half(0x12 + index * 4) & 511}`;
    else for (let i = 0; i < 8; i++) key += ` ${this.half(index * 16 + i * 2)}`;
    const changed = Math.max(
      ...(kind === "large" || (kind === "extended" && setup & 0x80)
        ? [chip.backgrounds.changedAt(kind === "large" ? 0 : ((setup >> 8) & 31) * 0x4000, 0x80000)]
        : [chip.backgrounds.changedAt(map, 0x2000), chip.backgrounds.changedAt(tiles, 0x10000)]),
      memory.palettes.changedAt(chip.half, 0x200),
      extended >= 0 ? memory.banks.changedAt(extended, 0x2000) : 0,
    );
    if (key === layer.key && changed <= layer.drawnAt) return false;
    layer.key = key;
    layer.drawnAt = memory.now;

    layer.dirty = true;
    this.previousBrushes.set(layer.marks);
    layer.marks.fill(0);
    if (kind === "text") this.drawText(layer, index, setup, tiles, map, extended);
    else this.drawTurned(layer.pixels, index, kind, setup, tiles, map, extended);
    if (setup & 0x40) {
      const size = this.half(0x4c);
      mosaic(layer.pixels, (size & 15) + 1, ((size >> 4) & 15) + 1);
    }
    return true;
  }

  /** A background of 8 x 8 tiles, 16 or 256 colours. */
  private drawText(
    { pixels: out, marks }: Layer,
    index: number,
    setup: number,
    tiles: number,
    map: number,
    ext: number,
  ) {
    const { backgrounds, half } = this.chip;
    const { bytes, words, halves, size } = backgrounds;
    const many = (setup & 0x80) !== 0;
    const colours = ext >= 0 ? this.memory.banks.halves : this.memory.palettes.halves;
    const palette = ext >= 0 ? ext >> 1 : half >> 1;
    const wide = setup & 0x4000 ? 511 : 255;
    const high = setup & 0x8000 ? 511 : 255;
    const right = this.half(0x10 + index * 4);
    const down = this.half(0x12 + index * 4);
    for (let y = 0; y < HEIGHT; y++) {
      const v = (y + down) & high;
      const row = map + ((v >> 3) & 31) * 64 + (v > 255 ? (wide > 255 ? 0x1000 : 0x800) : 0);
      for (let x = -(right & 7); x < WIDTH; x += 8) {
        const u = (x + right) & wide;
        const at = row + ((u >> 3) & 31) * 2 + (u > 255 ? 0x800 : 0);
        const entry = at < size ? (halves[at >> 1] ?? 0) : 0;
        const line = entry & 0x800 ? 7 - (v & 7) : v & 7;
        const flip = entry & 0x400 ? 7 : 0;
        const from = Math.max(0, -x);
        const to = Math.min(8, WIDTH - x);
        let o = y * WIDTH + x + from;
        if (many) {
          const tile = tiles + (entry & 0x3ff) * 64 + line * 8;
          const p = palette + (ext >= 0 ? (entry >> 12) * 256 : 0);
          for (let i = from; i < to; i++) {
            const c = tile < size ? (bytes[tile + (i ^ flip)] ?? 0) : 0;
            out[o++] = c && ext !== -1 ? (colours[p + c] ?? 0) | SOLID : c ? SOLID : 0;
          }
        } else {
          const tile = tiles + (entry & 0x3ff) * 32 + line * 4;
          if (this.printed && !(entry & 0xc00) && !(setup & 0x40) && (!line || !y))
            this.printed.tile(backgrounds, tile - line * 4, x, y - line);
          const dots = tile < size ? (words[tile >> 2] ?? 0) : 0;
          if (dots === 0) {
            out.fill(0, o, o + to - from);
            continue;
          }
          const p = palette + (entry >> 12) * 16;
          const writers = !(entry & 0xc00) && !(setup & 0x40) && backgrounds.tiles.get(tile - line * 4);
          if (writers)
            for (let i = from; i < to; i++) {
              const stamp = writers[line * 8 + i];
              marks[o + i - from] = stamp
                ? placeStamp(stamp, x, y - line)
                : backgrounds.art.has(tile - line * 4)
                  ? ART | (tile - line * 4)
                  : 0;
            }
          else if (this.printed && backgrounds.art.has(tile - line * 4))
            marks.fill(ART | (tile - line * 4), o, o + to - from);
          for (let i = from; i < to; i++) {
            const c = (dots >>> ((i ^ flip) * 4)) & 15;
            out[o++] = c ? (colours[p + c] ?? 0) | SOLID : 0;
          }
        }
      }
    }
    this.printed?.place(backgrounds, marks, WIDTH, HEIGHT);
  }

  /** A background that can be turned and scaled: tiles, or a picture of its own. */
  private drawTurned(
    out: Uint16Array,
    index: number,
    kind: "turned" | "extended" | "large",
    setup: number,
    tiles: number,
    map: number,
    ext: number,
  ) {
    const { registers, backgrounds, half } = this.chip;
    const { bytes, halves, size } = backgrounds;
    const { banks, palettes } = this.memory;
    const palette = half >> 1;
    const at = index * 16;
    const signed = (offset: number) => (this.half(offset) << 16) >> 16;
    const [ax, bx, ay, by] = [signed(at), signed(at + 2), signed(at + 4), signed(at + 6)];
    const startX = ((registers.words[(at + 8) >> 2] ?? 0) << 4) >> 4;
    const startY = ((registers.words[(at + 12) >> 2] ?? 0) << 4) >> 4;
    const isPicture = kind === "extended" && (setup & 0x80) !== 0;
    const isDirect = isPicture && (setup & 4) !== 0;
    const picture = ((setup >> 8) & 31) * 0x4000;
    const s = setup >> 14;
    let wide = 128 << s;
    let high = wide;
    if (kind === "large") [wide, high] = s & 1 ? [1024, 512] : [512, 1024];
    else if (isPicture) [wide, high] = ([[128, 128], [256, 256], [512, 256], [512, 512]] as const)[s as 0]; // biome-ignore format: a table
    const wraps = (setup & 0x2000) !== 0;
    for (let y = 0, o = 0; y < HEIGHT; y++) {
      let u = startX + bx * y;
      let v = startY + by * y;
      for (let x = 0; x < WIDTH; x++, o++, u += ax, v += ay) {
        let px = u >> 8;
        let py = v >> 8;
        if (wraps) {
          px &= wide - 1;
          py &= high - 1;
        } else if (px < 0 || py < 0 || px >= wide || py >= high) {
          out[o] = 0;
          continue;
        }
        if (isDirect) {
          const c = halves[(picture >> 1) + py * wide + px] ?? 0;
          out[o] = c & SOLID ? c : 0;
          continue;
        }
        let c = 0;
        let colours = palette;
        if (kind === "large") c = bytes[py * wide + px] ?? 0;
        else if (isPicture) c = bytes[picture + py * wide + px] ?? 0;
        else if (kind === "turned") {
          const tile = bytes[map + (py >> 3) * (wide >> 3) + (px >> 3)] ?? 0;
          c = bytes[tiles + tile * 64 + (py & 7) * 8 + (px & 7)] ?? 0;
        } else {
          const entry = halves[(map >> 1) + (py >> 3) * (wide >> 3) + (px >> 3)] ?? 0;
          const tx = entry & 0x400 ? 7 - (px & 7) : px & 7;
          const ty = entry & 0x800 ? 7 - (py & 7) : py & 7;
          const from = tiles + (entry & 0x3ff) * 64 + ty * 8 + tx;
          c = from < size ? (bytes[from] ?? 0) : 0;
          if (ext >= 0) colours = (ext >> 1) + (entry >> 12) * 256;
        }
        out[o] = c ? ((ext >= 0 ? banks : palettes).halves[colours + c] ?? 0) | SOLID : 0;
      }
    }
  }

  private updateSprites(control: number): boolean {
    const { memory, chip, sprites } = this;
    const { half } = chip;
    const extended = control >>> 31 ? memory.extendedSpritePalette(chip) : -2;
    const key = `${control & 0x80700070} ${extended} ${this.half(0x4c) >> 8}`;
    const changed = Math.max(
      memory.spriteLists.changedAt(half, 0x400),
      memory.palettes.changedAt(half + 0x200, 0x200),
      chip.sprites.changedAt(0, chip.sprites.size),
      extended >= 0 ? memory.banks.changedAt(extended, 0x2000) : 0,
    );
    if (key === sprites.key && changed <= sprites.drawnAt) return false;
    sprites.key = key;
    sprites.drawnAt = memory.now;
    sprites.pixels.fill(0);
    sprites.dirty = true;
    this.previousBrushes.set(sprites.marks);
    sprites.marks.fill(0);
    this.spriteMarks.fill(0);
    this.spriteWindow.fill(0);
    for (let i = 0; i < 128; i++) this.drawSprite(half + i * 8, control, extended);
    this.printed?.place(chip.sprites, sprites.marks, WIDTH, HEIGHT);
    return true;
  }

  /** One sprite, given where it is in the list. Sprites earlier in the list win from later ones. */
  private drawSprite(at: number, control: number, extended: number) {
    const { memory, chip, spriteMarks, spriteWindow } = this;
    const list = memory.spriteLists.halves;
    const [a, b, c] = [list[at >> 1] ?? 0, list[(at >> 1) + 1] ?? 0, list[(at >> 1) + 2] ?? 0];
    const isTurned = (a & 0x100) !== 0;
    const shape = a >> 14;
    if ((!isTurned && a & 0x200) || shape === 3) return;
    const width = SPRITE_WIDTHS[shape as 0][(b >> 14) as 0];
    const height = SPRITE_HEIGHTS[shape as 0][(b >> 14) as 0];
    const room = isTurned && a & 0x200 ? 2 : 1;
    const top = a & 0xff;
    const left = ((b & 0x1ff) << 23) >> 23;
    const kind = (a >> 10) & 3;
    const isWindow = kind === 2;
    const isBitmap = kind === 3;
    const many = (a & 0x2000) !== 0;
    const number = c & 0x3ff;
    const priority = (c >> 10) & 3;
    const bank = c >> 12;
    if (isBitmap && bank === 0) return;
    const marks = priority | (isBitmap ? BITMAP | (bank << 4) : kind === 1 ? TRANSLUCENT : NORMAL);

    // where its first pixel is, and how far apart its rows of tiles (or of pixels) are
    let start: number;
    let stride: number;
    if (isBitmap) {
      if (control & 0x40) [start, stride] = [number * (128 << ((control >> 22) & 1)), width * 2];
      else if (control & 0x20) [start, stride] = [(number & 31) * 16 + (number & ~31) * 128, 512];
      else [start, stride] = [(number & 15) * 16 + (number & ~15) * 128, 256];
    } else if (control & 0x10) {
      [start, stride] = [number * (32 << ((control >> 20) & 3)), width * (many ? 8 : 4)];
    } else [start, stride] = [number * 32, 1024];

    const { bytes, halves } = chip.sprites;
    const isOwnPalette = many && extended !== -2;
    const colours = isOwnPalette ? memory.banks.halves : memory.palettes.halves;
    const palette = isOwnPalette
      ? (extended >> 1) + bank * 256
      : ((chip.half + 0x200) >> 1) + (many ? 0 : bank * 16);

    let [ax, bx, ay, by] = [256, 0, 0, 256];
    if (isTurned) {
      const turn = ((chip.half + ((b >> 9) & 31) * 32) >> 1) + 3;
      const part = (i: number) => ((list[turn + i * 4] ?? 0) << 16) >> 16;
      [ax, bx, ay, by] = [part(0), part(1), part(2), part(3)];
    } else {
      if (b & 0x1000) ax = -256;
      if (b & 0x2000) by = -256;
    }
    const mosaicSize = a & 0x1000 && !isWindow ? this.half(0x4c) >> 8 : 0;
    const blockX = (mosaicSize & 15) + 1;
    const blockY = ((mosaicSize >> 4) & 15) + 1;
    const [boxW, boxH] = [width * room, height * room];
    // a flipped sprite is one turned around the middle of its middle pixels
    const nudgeX = !isTurned && ax < 0 ? -1 : 0;
    const nudgeY = !isTurned && by < 0 ? -1 : 0;
    const upright = !isWindow && !isBitmap && !many && ax === 256 && by === 256 && !bx && !ay && !mosaicSize;
    if (this.printed && upright) {
      for (let v = 0; v < height; v += 8)
        for (let u = 0; u < width; u += 8) {
          const y = ((top + v + (boxH - height) / 2 + 64) % 256) - 64;
          this.printed.tile(
            chip.sprites,
            start + (v >> 3) * stride + (u >> 3) * 32,
            left + u + (boxW - width) / 2,
            y,
          );
        }
    }
    const fromX = Math.max(0, -left);
    const toX = Math.min(boxW, WIDTH - left);
    for (let line = 0; line < boxH; line++) {
      const y = (top + line) & 0xff;
      if (y >= HEIGHT) continue;
      const cy = Math.max(0, line - (y % blockY)) - boxH / 2;
      for (let i = fromX; i < toX; i++) {
        const x = left + i;
        const o = y * WIDTH + x;
        const old = spriteMarks[o] ?? 0;
        if (!isWindow && old !== 0 && (old & 3) <= priority) continue;
        const cx = Math.max(0, i - (x % blockX)) - boxW / 2;
        const u = ((ax * cx + bx * cy) >> 8) + width / 2 + nudgeX;
        const v = ((ay * cx + by * cy) >> 8) + height / 2 + nudgeY;
        if (u < 0 || v < 0 || u >= width || v >= height) continue;
        let colour: number;
        if (isBitmap) {
          colour = halves[(start + v * stride + u * 2) >> 1] ?? 0;
          if (!(colour & SOLID)) continue;
        } else {
          const tile = start + (v >> 3) * stride;
          const dot = many
            ? (bytes[tile + (u >> 3) * 64 + (v & 7) * 8 + (u & 7)] ?? 0)
            : ((bytes[tile + (u >> 3) * 32 + (v & 7) * 4 + ((u & 7) >> 1)] ?? 0) >> ((u & 1) * 4)) & 15;
          if (dot === 0) continue;
          colour = (colours[palette + dot] ?? 0) | SOLID;
        }
        if (isWindow) spriteWindow[o] = 1;
        else {
          this.sprites.pixels[o] = colour;
          const offset = start + (v >> 3) * stride + (u >> 3) * 32;
          const writer = upright && chip.sprites.tiles.get(offset)?.[(v & 7) * 8 + (u & 7)];
          this.sprites.marks[o] = writer
            ? placeStamp(writer, x - (u & 7), y - (v & 7))
            : upright && chip.sprites.art.has(offset)
              ? ART | offset
              : 0;
          spriteMarks[o] = marks;
        }
      }
    }
  }

  /** Which layers (bits 0 to 4) and whether effects (bit 5) show at each pixel of a line. */
  private applyWindows(control: number, y: number) {
    const { allowed, spriteWindow } = this;
    const outside = this.half(0x4a);
    const inside = this.half(0x48);
    allowed.fill(outside & 0x3f);
    if (control & 0x8000)
      for (let x = 0; x < WIDTH; x++) if (spriteWindow[y * WIDTH + x]) allowed[x] = (outside >> 8) & 0x3f;
    for (const w of [1, 0]) {
      if (!((control >> (13 + w)) & 1)) continue;
      const [across, along] = [this.half(0x40 + w * 2), this.half(0x44 + w * 2)];
      const [left, right, top, bottom] = [across >> 8, across & 255, along >> 8, along & 255];
      if (top <= bottom ? y < top || y >= bottom : y < top && y >= bottom) continue;
      const mask = (inside >> (w * 8)) & 0x3f;
      if (left <= right) allowed.fill(mask, left, right);
      else {
        allowed.fill(mask, left);
        allowed.fill(mask, 0, right);
      }
    }
  }

  /** Puts one line's layers over each other and blends them; `isBare`: once more, without the letters. */
  private stack(y: number, control: number, kinds: readonly Kind[], isBare: boolean) {
    const { memory, chip, picture, spriteMarks, allowed, first, second, third } = this;
    const { layers } = picture;
    const order = this.stackedOrder;
    const [front, back] = isBare ? [picture.bareFront, picture.bareBack] : [picture.front, picture.back];
    const dotsOf = (layer: Layer) => (isBare ? layer.bare : layer.pixels);
    const sprites = dotsOf(this.sprites);
    const hasWindows = (control & 0xe000) !== 0;
    const blend = this.half(0x50);
    const effect = (blend >> 6) & 3;
    const weightA = Math.min(16, this.half(0x52) & 31);
    const weightB = picture.worldWeight;
    const by = picture.brightness;
    const backdrop = (memory.palettes.halves[chip.half >> 1] ?? 0) & 0x7fff;

    /** The colour of `a` over `b`, with whatever the registers say happens to it. */
    const finish = (a: number, b: number, effects: boolean): number => {
      const colour = six(a);
      const isTarget = effects && (blend & (a >> LAYER_SHIFT) & 0x3f) !== 0;
      if (((blend >> 8) & (b >> LAYER_SHIFT) & 0x3f) !== 0) {
        if (a & IS_BITMAP) {
          const alpha = (a >> ALPHA_SHIFT) & 31;
          return mix(colour, six(b), alpha, 16 - alpha);
        }
        if (a & IS_TRANSLUCENT || (isTarget && effect === 1)) return mix(colour, six(b), weightA, weightB);
      }
      return isTarget && effect >= 2 ? brighten(colour, by, effect === 2) : colour;
    };

    const places = [0, 1, 2, 3].map((i) => placeOf(this.half(8 + i * 2) & 3, i));
    if (hasWindows) this.applyWindows(control, y);
    else allowed.fill(0x3f);
    const line = y * WIDTH;
    first.fill(backdrop | BACKDROP);
    second.fill(0);
    third.fill(0);
    if (!isBare) layers.fill(0, line, line + WIDTH);
    for (let priority = 3; priority >= 0; priority--) {
      for (let i = 3; i >= 0; i--) {
        const kind = kinds[i];
        if (kind === "off" || (this.half(8 + i * 2) & 3) !== priority) continue;
        const mark = 1 << (LAYER_SHIFT + i);
        const isWorld = kind === "world";
        const pixels = dotsOf(this.backgrounds[i as 0]);
        for (let x = 0; x < WIDTH; x++) {
          const c = isWorld ? SOLID : (pixels[line + x] ?? 0);
          if (c < SOLID || !(((allowed[x] ?? 0) >> i) & 1)) continue;
          third[x] = second[x] ?? 0;
          second[x] = first[x] ?? 0;
          first[x] = isWorld ? mark | WORLD : (c & 0x7fff) | mark;
          if (!isBare) layers[line + x] = (layers[line + x] ?? 0) | (16 << i);
        }
      }
      if (!(control & 0x1000)) continue;
      for (let x = 0; x < WIDTH; x++) {
        const marks = sprites[line + x] ? (spriteMarks[line + x] ?? 0) : 0;
        if (marks === 0 || (marks & 3) !== priority || !((allowed[x] ?? 0) & 16)) continue;
        const kind = marks & 12;
        third[x] = second[x] ?? 0;
        second[x] = first[x] ?? 0;
        first[x] =
          ((sprites[line + x] ?? 0) & 0x7fff) |
          SPRITE |
          (kind === TRANSLUCENT ? IS_TRANSLUCENT : 0) |
          (kind === BITMAP ? IS_BITMAP | (((marks >> 4) + 1) << ALPHA_SHIFT) : 0);
      }
    }

    for (let x = 0; x < WIDTH; x++) {
      const a = first[x] ?? 0;
      let b = second[x] ?? 0;
      const o = line + x;
      const effects = ((allowed[x] ?? 0) & 32) !== 0;
      const layer = (a >> LAYER_SHIFT) & 0x3f;
      if (!isBare) {
        layers[o] = (layers[o] ?? 0) | (a & WORLD ? ON_TOP.WORLD : 31 - Math.clz32(layer));
        const top = 31 - Math.clz32(((a & WORLD ? b : a) >> LAYER_SHIFT) & 0x3f);
        const owner = top === ON_TOP.SPRITE ? this.sprites : this.backgrounds[top];
        const brush = owner?.marks[o] ?? 0;
        this.picture.brushes[o] =
          brush & WINDOW
            ? BRUSH.BORDER
            : top === ON_TOP.SPRITE && brush && brush < WINDOW
              ? BRUSH.SPRITE_TEXT
              : 0;
        const place =
          top < 4 && top >= 0
            ? (places[top] ?? LAST)
            : top === ON_TOP.SPRITE
              ? placeOf((spriteMarks[o] ?? 0) & 3, SPRITES)
              : LAST;
        order[o] = place | (a & WORLD ? BEHIND_WORLD : 0);
      }
      if (a & WORLD) {
        let how: number = HOW.WORLD;
        if ((blend >> 8) & (b >> LAYER_SHIFT) & 0x3f) how |= HOW.SEE_THROUGH;
        else if (effects && blend & 1 && effect >= 2) how |= effect === 2 ? HOW.BRIGHTER : HOW.DARKER;
        front[o] = finish(b, third[x] ?? 0, effects) | (how << 24);
        back[o] = six(b);
        continue;
      }
      if (b & WORLD) {
        const c = third[x] ?? 0;
        const isBlended = a & (IS_BITMAP | IS_TRANSLUCENT) || (effects && effect === 1 && blend & layer);
        if (blend & 0x100 && isBlended) {
          const alpha = a & IS_BITMAP ? (a >> ALPHA_SHIFT) & 31 : weightA;
          const isOnly = !((blend >> 8) & (c >> LAYER_SHIFT) & 0x3f);
          const how = HOW.BLENDED | (a & IS_BITMAP ? HOW.OWN_ALPHA : 0) | (isOnly ? HOW.OVER_WORLD_ONLY : 0);
          front[o] = six(a) | (how << 24);
          back[o] = six(c) | (alpha << 24);
          continue;
        }
        b = c;
      }
      front[o] = finish(a, b, effects);
      back[o] = 0;
    }
  }
}

type Kind = "off" | "world" | "text" | "turned" | "extended" | "large";

/** Copies what is new, and returns the lines it is on. */
function takeChanges(now: Uint16Array | Uint8Array, shown: Uint16Array | Uint8Array): Lines {
  const lines = changedLines(now, shown);
  if (lines !== NO_LINES) shown.set(now);
  return lines;
}

function changedLines(
  now: Uint16Array | Uint8Array | Uint32Array,
  shown: Uint16Array | Uint8Array | Uint32Array,
): Lines {
  let first = 0;
  while (first < PIXELS && now[first] === shown[first]) first++;
  if (first === PIXELS) return NO_LINES;
  let last = PIXELS - 1;
  while (now[last] === shown[last]) last--;
  return { from: first >> 8, to: (last >> 8) + 1 };
}

/** Each block of pixels shows its top left one. */
function mosaic(pixels: Uint16Array, wide: number, high: number) {
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++)
      pixels[y * WIDTH + x] = pixels[(y - (y % high)) * WIDTH + x - (x % wide)] ?? 0;
}
