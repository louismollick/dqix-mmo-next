/** Draws the game’s letters, smooth and at any size, from fonts of the page. */
import type { MessageGlyph } from "@dqix/wire/art";
import type { Scene } from "@dqix/wire/picture";
import type { TextBox } from "../game/reader-text";
import type { Dictionary } from "../language";
import type { Screen, ScreenView } from "./compose.ts";
import type { FlatPicture } from "./flat.ts";
import { BEHIND_WORLD, HOW } from "./flat.ts";
import { type GameFont, type Glyph, ROWS } from "./fonts.ts";
import { type Gl, newProgram, newTexture } from "./gl.ts";
import { type Caption, type DisplayLetter, localize } from "./labels.ts";
import type { Fonts } from "./letters.ts";

/** Room for the widest letter, and a dot on each side for curves that go beyond the game's. */
export const CELL = { WIDTH: 18, HEIGHT: ROWS + 2 };

/** How the page's font is laid over the game's: its size, and where the game's letters stand, in dots. */
type Fit = { size: number; base: number };

/**
 * A drawn letter, CELL's dots times the scale: for each pixel how much of it the letter covers, and how much
 * the letter with an outline does, 0 to 255 each.
 */
export type Drawn = { width: number; height: number; cover: Uint8Array };

/** From this size on, in pixels, browsers draw letters as shapes. */
const LARGE = 260;

/** Draws glyphs, one at a time; the caller keeps them. */
export class Ink {
  private readonly fits = new Map<number, Fit>();
  private readonly canvas = new OffscreenCanvas(1, 1);
  private readonly context;

  book: Dictionary | undefined;
  readonly names = new Set<string>();
  language(scene: Scene) {
    if (!this.dictionary) return;
    this.book = scene.english ? this.dictionary : undefined;
    this.names.clear();
    if (scene.vitals) for (const member of scene.vitals.members) this.names.add(member.name);
    else if (scene.dialogueNames) for (const name of scene.dialogueNames) this.names.add(name);
  }

  constructor(
    readonly fonts: Fonts,
    private readonly dictionary?: Dictionary,
  ) {
    const context = this.canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("This browser has no 2D canvas");
    this.context = context;
  }

  /** One of the fonts' glyphs, with its first column of ink one dot from the left and its top row one from the top. */
  draw(font: number, glyph: number, scale: number): Drawn {
    const { canvas, context, fonts } = this;
    const game = fonts.faces[font];
    const shape = game?.glyphs[glyph];
    if (!game || !shape) throw new Error("no such glyph");
    const fit = shape.text ? this.fitOf(game, font) : undefined;
    // Drawn larger and made smaller here: browsers make small text bolder, each in its own way, until its
    // size is so large that they fill it as any other shape.
    const by = fit ? Math.ceil(LARGE / (fit.size * scale)) : 1;
    canvas.width = CELL.WIDTH * scale * by;
    canvas.height = CELL.HEIGHT * scale * by;
    if (fit) this.drawText(game, fit, font, shape, scale * by);
    else this.drawDots(shape, scale);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const [width, height] = [CELL.WIDTH * scale, CELL.HEIGHT * scale];
    const cover = new Uint8Array(width * height * 2);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        let [ink, all] = [0, 0];
        for (let k = 0; k < by; k++) {
          const row = ((y * by + k) * canvas.width + x * by) * 4;
          for (let i = row; i < row + by * 4; i += 4) {
            // white on black: red says where the letter is
            const alpha = data[i + 3] ?? 0;
            ink += ((data[i] ?? 0) * alpha) / 255;
            all += alpha;
          }
        }
        const i = (y * width + x) * 2;
        const v = ink / (by * by);
        // the game's own signs come out blurred: cut at the level that keeps a line of one dot one dot wide
        cover[i] = fit ? v : Math.max(0, Math.min(255, (v - 128) * scale * 0.75 + 128));
        cover[i + 1] = fit ? all / (by * by) : (cover[i] ?? 0);
      }
    return { width, height, cover };
  }

  caption({ text, width, height, colour }: Caption, by: number) {
    const { canvas, context } = this;
    canvas.width = width * by;
    canvas.height = height * by;
    context.font = `500 ${12 * by}px sans-serif`;
    context.textBaseline = "middle";
    context.fillStyle = `rgb(${colour & 255},${(colour >> 8) & 255},${(colour >> 16) & 255})`;
    text.split("\n").forEach((line, i) => {
      context.fillText(line, by, (8 + 20 * i) * by, (width - 2) * by);
    });
    return context.getImageData(0, 0, canvas.width, canvas.height).data;
  }

  /** A local label has to fit the original room, even with a wider script. */
  label(text: string, width: number, scale: number) {
    const { canvas, context } = this;
    canvas.width = CELL.WIDTH * scale;
    canvas.height = CELL.HEIGHT * scale;
    context.font = `500 ${11 * scale}px sans-serif`;
    context.textBaseline = "middle";
    context.textAlign = "center";
    context.lineWidth = 2 * scale;
    context.lineJoin = "round";
    context.strokeStyle = "#000";
    context.fillStyle = "#fff";
    const x = (1 + width / 2) * scale;
    const w = (width - 0.5) * scale;
    context.strokeText(text, x, 7 * scale, w);
    context.fillText(text, x, 7 * scale, w);
    const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const cover = new Uint8Array(rgba.length / 2);
    for (let i = 0; i < rgba.length; i += 4) {
      const alpha = rgba[i + 3] ?? 0;
      cover[i / 2] = ((rgba[i] ?? 0) * alpha) / 255;
      cover[i / 2 + 1] = alpha;
    }
    return { cover };
  }

  /** All letters stand on the game's baseline, at one size, in the middle of the game's letter and no wider. */
  private drawText(game: GameFont, fit: Fit, font: number, { text, columns }: Glyph, scale: number) {
    const { context } = this;
    context.font = `${game.weight} ${fit.size * scale}px "${game.family}"`;
    context.textBaseline = "alphabetic";
    const box = context.measureText(text);
    const width = box.actualBoundingBoxRight + box.actualBoundingBoxLeft;
    // the small font is set tight: its letters stay as wide as the game's
    const room = (columns.length + (font === 0 ? 0 : 1)) * scale;
    const narrower = Math.max(0.7, Math.min(1, room / width));
    const middle = (1 + columns.length / 2) * scale;
    const x = middle - ((box.actualBoundingBoxRight - box.actualBoundingBoxLeft) / 2) * narrower;
    let y = (1 + fit.base) * scale;
    if (!/[\p{L}\p{N}]/u.test(text)) {
      const ink = columns.reduce((all, column) => all | column, 0);
      const [top, bottom] = [31 - Math.clz32(ink & -ink), 32 - Math.clz32(ink)];
      y = (1 + (top + bottom) / 2) * scale + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2;
    }
    context.setTransform(narrower, 0, 0, 1, x, y);
    context.lineWidth = 2 * scale;
    context.lineJoin = "round";
    context.strokeStyle = "#000";
    context.strokeText(text, 0, 0);
    context.fillStyle = "#fff";
    context.fillText(text, 0, 0);
    context.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** The size is between what makes H as tall as the game's and what makes x so. */
  private fitOf({ glyphs, family, weight }: GameFont, font: number): Fit | undefined {
    const known = this.fits.get(font);
    if (known) return known;
    const tall = (text: string) => {
      const ink = glyphs.find((g) => g.text === text)?.columns.reduce((all, column) => all | column, 0) ?? 0;
      return { top: 31 - Math.clz32(ink & -ink), bottom: 32 - Math.clz32(ink) };
    };
    const [H, x] = [tall("H"), tall("x")];
    if (H.bottom === 0 || x.bottom === 0) return undefined;
    this.context.font = `${weight} 100px "${family}"`;
    const ascent = (text: string) => this.context.measureText(text).actualBoundingBoxAscent / 100;
    const size = ((H.bottom - H.top) / ascent("H") + (x.bottom - x.top) / ascent("x")) / 2;
    const fit = { size, base: H.bottom };
    this.fits.set(font, fit);
    return fit;
  }

  private drawDots({ columns }: Glyph, scale: number) {
    const { context, canvas } = this;
    const dots = new OffscreenCanvas(CELL.WIDTH, CELL.HEIGHT);
    const small = dots.getContext("2d");
    if (small) small.fillStyle = "#fff";
    columns.forEach((column, x) => {
      for (let y = 0; y < ROWS; y++) if ((column >> y) & 1) small?.fillRect(x + 1, y + 1, 1, 1);
    });
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = scale > 2 ? "high" : "low";
    context.drawImage(dots, 0, 0, canvas.width, canvas.height);
  }
}

/** The sheet all glyphs of a size are kept in: so many beside each other, and below. */
const SHEET = { COLUMNS: 24, ROWS: 22 };
/** x, y, cell as shorts, then tint, kind, outline and backdrop with their weights. */
const STRIDE = 20;

const VERTEX = `#version 300 es
precision highp usampler2D;
layout(location = 0) in ivec3 letter; // x, y, cell
layout(location = 1) in vec4 colour;
layout(location = 2) in uvec2 kind;   // place in the order, and whether it is on a sprite
layout(location = 4) in uvec4 under; // backdrop RGB or 255 for world only, and second weight
layout(location = 3) in vec4 around;  // its outline's colour, and whether it has one
uniform usampler2D moves;
uniform bool hasMoves;
uniform float side;
out vec2 cell;      // in the sheet, in dots
out vec2 at;        // where it is in the DS's picture, before it moves
flat out vec4 tint;
flat out vec4 outline;
flat out uvec4 backdrop;
flat out uint place;
flat out float moved;
void main() {
  const vec2 size = vec2(${CELL.WIDTH}, ${CELL.HEIGHT});
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * size;
  cell = vec2(letter.z % ${SHEET.COLUMNS}, letter.z / ${SHEET.COLUMNS}) * size + corner;
  at = vec2(letter.xy) - 1.0 + corner;
  uint which = hasMoves ? texelFetch(moves, clamp(letter.xy + ivec2(2, 6), ivec2(0), ivec2(255, 191)) >> 3, 0).r : 0u;
  moved = (which & (kind.y != 0u ? 2u : 1u)) != 0u ? side : 0.0;
  tint = colour;
  outline = around;
  backdrop = under;
  place = kind.x;
  vec2 to = vec2(at.x + moved + side, at.y) / vec2(256.0 + 2.0 * side, 192.0);
  gl_Position = vec4(to.x * 2.0 - 1.0, 1.0 - to.y * 2.0, 0.0, 1.0);
}`;

/** Store the blend target under each dot with its clipping order. The new
 * outline can also extend beyond the original ink, where it uses the letter's
 * default target. Only six bits of each RGB channel hold colour. */
export function letterTargets(picture: FlatPicture, targets: Uint32Array) {
  const { front, back, order } = picture;
  for (let i = 0; i < order.length; i++) {
    const how = (front[i] ?? 0) >>> 24;
    const target = !(how & HOW.BLENDED) ? 254 : how & HOW.OVER_WORLD_ONLY ? 255 : (back[i] ?? 0);
    targets[i] = (target << 8) | (order[i] ?? 0);
  }
}

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision highp usampler2D;
in vec2 cell;
in vec2 at;
flat in vec4 tint;
flat in vec4 outline;
flat in uvec4 backdrop;
flat in uint place;
flat in float moved;
out vec4 result;
uniform sampler2D sheet;
uniform sampler2D world;
uniform usampler2D order;
uniform usampler2D moves;
uniform bool hasMoves;
uniform float side;
uniform float scale;
uniform float fade;
uniform uint worldPlace;
void main() {
  ivec2 here = ivec2(floor(at));
  if (any(lessThan(here, ivec2(0))) || here.x > 255 || here.y > 191) discard;
  uvec4 pixel = texelFetch(order, here, 0);
  uint on = pixel.r;
  if ((on & 63u) < place) discard;
  // under something that moved here
  if (hasMoves && moved == 0.0 && at.x >= side && texelFetch(moves, (here - ivec2(side, 0)) >> 3, 0).r != 0u) discard;
  vec2 covers = texelFetch(sheet, ivec2(cell * scale), 0).rg;
  float cover = mix(covers.r, covers.g, outline.a);
  vec4 behind = texelFetch(world, ivec2(gl_FragCoord.xy), 0);
  if ((on & ${BEHIND_WORLD}u) != 0u && place > worldPlace && moved == 0.0) cover *= 1.0 - behind.a;
  // tint is 6 bits a channel in bytes
  vec3 own = outline.a > 0.0 ? mix(outline.rgb, tint.rgb, covers.r / max(covers.g, 0.01)) : tint.rgb;
  own *= 255.0 / 63.0;
  vec3 colour = own;
  uvec3 fallback = pixel.g == 254u || (on & 63u) != place ? backdrop.rgb : pixel.gba;
  if (behind.a > 0.0 || fallback.r != 255u) {
    vec3 other = behind.a > 0.0 ? behind.rgb : vec3(fallback) / 63.0;
    colour = min((own * (tint.a * 255.0) + other * float(backdrop.a)) / 16.0, 1.0);
  }
  result = vec4(fade > 0.0 ? mix(colour, vec3(1.0), fade) : colour * (1.0 + fade), cover);
}`;

function cellKey(letter: DisplayLetter) {
  return letter.label ? `${letter.width}:${letter.label}` : letter.font * 0x10000 + letter.glyph;
}

/** Draws a 2D chip's letters over its screen. One serves both chips. */
export class LetterDrawer {
  private readonly program;
  private readonly array;
  private readonly buffer;
  private readonly orders;
  private readonly targets = new Uint32Array(256 * 192);
  private lastPicture?: FlatPicture;
  private lastVersion = -1;
  private sheet: WebGLTexture | null = null;
  private scale = 0;
  private readonly cells = new Map<number | string, number>();

  constructor(
    private readonly gl: Gl,
    private readonly ink: Ink,
  ) {
    this.program = newProgram(gl, VERTEX, FRAGMENT);
    this.orders = newTexture(gl, gl.RGBA8UI, 256, 192);
    this.array = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.vertexAttribIPointer(0, 3, gl.SHORT, STRIDE, 0);
    gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, STRIDE, 6);
    gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, STRIDE, 10);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, STRIDE, 12);
    gl.vertexAttribIPointer(4, 4, gl.UNSIGNED_BYTE, STRIDE, 16);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }

  /** `screen` was just composed from `picture`; `world` and `moves` are the textures it was made with. */
  draw(
    screen: Screen,
    picture: FlatPicture,
    world: WebGLTexture | null,
    moves: WebGLTexture,
    view: ScreenView,
    boxes: TextBox[],
  ) {
    const { gl, program } = this;
    if (picture.letters.length === 0) return;
    let letters = this.ink.book
      ? localize(picture.letters, this.ink.fonts, this.ink.book, this.ink.names, boxes)
      : picture.letters;
    // Evict between draws only. Earlier instances in this batch still
    // refer to the current sheet until the draw call below.
    const count = SHEET.COLUMNS * SHEET.ROWS;
    let keys = new Set(letters.map(cellKey));
    if (keys.size > count) {
      boxes.length = 0;
      letters = picture.letters;
      keys = new Set(letters.map(cellKey));
    }
    let needed = this.cells.size;
    for (const key of keys) if (!this.cells.has(key)) needed++;
    if (this.scale !== view.scale || needed > count) {
      gl.deleteTexture(this.sheet);
      this.sheet = newTexture(
        gl,
        gl.RG8,
        CELL.WIDTH * view.scale * SHEET.COLUMNS,
        CELL.HEIGHT * view.scale * SHEET.ROWS,
      );
      this.scale = view.scale;
      this.cells.clear();
    }
    const bytes = new ArrayBuffer(letters.length * STRIDE);
    const shorts = new Int16Array(bytes);
    const all = new Uint8Array(bytes);
    letters.forEach((letter, i) => {
      shorts.set([letter.x, letter.y, this.cellOf(letter, view.scale)], i * (STRIDE / 2));
      const { shown, outline, blend, place, isSprite } = letter;
      const backdrop = blend?.backdrop ?? 255;
      all.set([backdrop, backdrop >> 8, backdrop >> 16, blend?.other ?? 0], i * STRIDE + 16);
      all.set([shown, shown >> 8, shown >> 16, blend?.own ?? 16, place, isSprite ? 1 : 0], i * STRIDE + 6);
      if (outline >= 0) all.set([outline, outline >> 8, outline >> 16, 255], i * STRIDE + 12);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen.framebuffer);
    gl.viewport(0, 0, screen.width, screen.height);
    gl.useProgram(program.program);
    [this.sheet, world, this.orders, moves].forEach((texture, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(program.at(["sheet", "world", "order", "moves"][i] ?? ""), i);
    });
    if (this.lastPicture !== picture || this.lastVersion !== picture.version) {
      this.lastPicture = picture;
      this.lastVersion = picture.version;
      gl.activeTexture(gl.TEXTURE2);
      letterTargets(picture, this.targets);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        0,
        256,
        192,
        gl.RGBA_INTEGER,
        gl.UNSIGNED_BYTE,
        new Uint8Array(this.targets.buffer),
      );
    }
    gl.uniform1i(program.at("hasMoves"), view.moves ? 1 : 0);
    gl.uniform1f(program.at("side"), view.side);
    gl.uniform1f(program.at("scale"), view.scale);
    gl.uniform1f(program.at("fade"), picture.fade / 16);
    gl.uniform1ui(program.at("worldPlace"), picture.worldPlace);
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STREAM_DRAW);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, letters.length);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Where a glyph is in the sheet; it is drawn there when first needed. */
  private cellOf(letter: DisplayLetter, scale: number): number {
    const { gl, cells } = this;
    const [width, height] = [CELL.WIDTH * scale, CELL.HEIGHT * scale];
    const key = cellKey(letter);
    const known = cells.get(key);
    if (known !== undefined) return known;
    const cell = cells.size;
    cells.set(key, cell);
    const [x, y] = [(cell % SHEET.COLUMNS) * width, Math.floor(cell / SHEET.COLUMNS) * height];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sheet);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
    const { cover } = letter.label
      ? this.ink.label(letter.label, letter.width ?? 11, scale)
      : this.ink.draw(letter.font, letter.glyph, scale);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, width, height, gl.RG, gl.UNSIGNED_BYTE, cover);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    return cell;
  }
}

/**
 * If a texture is one of the game's letters: the same `by` times as large, with the letter drawn anew. Its
 * edges are see-through, in the letter's colour.
 */
export function inkTexture(ink: Ink, ref: MessageGlyph, colour: number, by: number) {
  const { font, glyph, style } = ref;
  const shape = ink.fonts.faces[font]?.glyphs[glyph];
  // The outlined sheet is shifted down and right. Keep its original edge.
  if (!shape?.ink || style === 2 || shape.left + shape.columns.length > 15) return;
  const letter = { font, glyph, x: 1 + shape.left, y: 1, colour };
  const width = 16,
    height = 16;
  const { cover, ...drawn } = ink.draw(letter.font, letter.glyph, by);
  const [left, top] = [(letter.x - 1) * by, (letter.y - 1) * by];
  const out = new Uint32Array(width * height * by * by).fill(letter.colour & 0xffffff);
  for (let y = 0; y < Math.min(drawn.height, height * by - top); y++)
    for (let x = Math.max(0, -left); x < Math.min(drawn.width, width * by - left); x++) {
      const o = (top + y) * width * by + left + x;
      out[o] = (letter.colour & 0xffffff) + (cover[(y * drawn.width + x) * 2] ?? 0) * 0x1000000;
    }
  return { dots: out, letter };
}
