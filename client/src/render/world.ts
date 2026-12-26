/**
 * The second half of the DS's 3D chip: fills the polygons, on the graphics card, at any size and as wide as
 * the window. The result is a texture (`World.texture`): the colours, and how solid each pixel is.
 */
import type { DisplayGhost as Ghost } from "@dqix/wire/stream";
import { NO_CORNER, POLYGON, type Polygons } from "./geometry.ts";
import { GhostModel } from "./ghost.ts";
import { type Gl, newProgram, newTexture, WHOLE } from "./gl.ts";
import type { Ink } from "./ink.ts";
import type { Caption } from "./labels.ts";
import type { Memory } from "./memory.ts";
import type { MeshDraw } from "./mesh.ts";
import { MESH_VERTEX, MeshBuffers } from "./mesh-gl.ts";
import { formatOf, hasLevels, heightOf, Textures, widthOf } from "./textures.ts";
import { Reach, reachOf } from "./wide.ts";

/** One vertex: x y z w as floats, s t as shorts, red green blue alpha, and four marks (see VERTEX). */
const STRIDE = 28;

const VERTEX = `#version 300 es
layout(location = 0) in vec4 position;
layout(location = 1) in vec2 coordinate;
layout(location = 2) in vec4 colour;
layout(location = 3) in uvec4 marks; // how colours combine, polygon id, textured 1 | fog 2, its real edges
out vec4 tint;
out vec2 dot;
out vec3 toEdges;
flat out uvec4 kind;
void main() {
  gl_Position = position;
  tint = colour;
  dot = coordinate / 16.0;
  kind = marks;
  // straight across the screen, not in depth: undone with 1/w in the other shader
  int corner = gl_VertexID % 3;
  toEdges = vec3(corner == 0, corner == 1, corner == 2) * position.w;
}`;

/** One pixel of a polygon, in the DS's own steps: 6 bits a colour, 5 bits of alpha. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec4 tint;
in vec2 dot;
in vec3 toEdges;
flat in uvec4 kind;
layout(location = 0) out vec4 colourOut;
// polygon id, near one of the polygon's edges, and in alpha 0 for fog, NO_FOG for none: so small that
// blending see-through pixels leaves the rest as it was, while the larger alpha wins
layout(location = 1) out vec4 marksOut;
uniform sampler2D image;
uniform vec4 piece;         // logical size, then top-left in a guest atlas (negative x for a normal texture)
uniform bool isSmooth;      // see-through levels are drawn as slopes instead of steps
uniform bool isHighlight;
uniform int leastAlpha;     // pixels must be more solid than this
uniform int part;           // 0 every pixel, 1 only the solid ones, 2 only the see-through ones
uniform float edgeWidth;
uniform uint toon[32];

ivec3 six(uint c) {
  ivec3 five = ivec3(c & 31u, (c >> 5) & 31u, (c >> 10) & 31u);
  return five * 2 + ivec3(greaterThan(five, ivec3(0)));
}
ivec4 steps(vec4 texel) {
  ivec3 five = ivec3(texel.rgb * 31.0 + 0.49);
  return ivec4(five * 2 + ivec3(greaterThan(five, ivec3(0))), int(texel.a * 31.0 + 0.49));
}
void main() {
  ivec3 vertex = ivec3((tint.rgb * 2.0 + 1.0) / 8.0);
  int alpha = int(tint.a + 0.49);
  uint how = kind.x;
  ivec3 shade = ivec3(0);
  if (how == 2u) {
    shade = six(toon[vertex.r >> 1]);
    vertex = isHighlight ? ivec3(vertex.r) : shade;
  }
  ivec3 colour = vertex;
  if ((kind.z & 1u) != 0u) {
    vec2 size = piece.xy;
    ivec4 texel;
    if (piece.z < 0.0) texel = steps(texture(image, dot / size));
    else {
      // Framebuffer copies have the bottom row first. Clamp within this piece, not the whole atlas.
      ivec2 pixel = ivec2(piece.zw + clamp(floor(dot), vec2(0.0), size - 1.0));
      pixel.y = textureSize(image, 0).y - 1 - pixel.y;
      texel = steps(texelFetch(image, pixel, 0));
    }
    if (isSmooth) {
      // where the DS draws nothing, nothing is drawn; elsewhere the four dots around, by how solid they are
      if (texel.a <= leastAlpha) discard;
      vec2 corner = floor(dot - 0.5);
      vec2 f = dot - 0.5 - corner;
      vec4 sum = vec4(0.0);
      for (int i = 0; i < 4; i++) {
        vec2 step = vec2(i & 1, i >> 1);
        vec4 near = texture(image, (corner + step + 0.49) / size);
        if (near.a * 31.0 <= float(leastAlpha) + 0.49) near.a = 0.0;
        vec2 weight = mix(1.0 - f, f, step);
        sum += vec4(near.rgb * near.a, near.a) * weight.x * weight.y;
      }
      if (sum.a > 0.0) texel = ivec4(steps(vec4(sum.rgb / sum.a, 1.0)).rgb, max(texel.a, int(sum.a * 31.0 + 0.49)));
    }
    if (how == 1u) colour = (texel.rgb * texel.a + vertex * (31 - texel.a)) / 31;
    else {
      colour = ((texel.rgb + 1) * (vertex + 1) - 1) >> 6;
      alpha = ((texel.a + 1) * (alpha + 1) - 1) >> 5;
    }
  }
  if (how == 2u && isHighlight) colour = min(colour + shade, ivec3(63));
  if (alpha <= leastAlpha || (part == 1 && alpha < 31) || (part == 2 && alpha == 31)) discard;

  // how many pixels to each edge of this triangle that is one of the polygon's too
  vec3 across = toEdges * gl_FragCoord.w;
  vec3 pixels = across / max(vec3(length(vec2(dFdx(across.x), dFdy(across.x))),
    length(vec2(dFdx(across.y), dFdy(across.y))), length(vec2(dFdx(across.z), dFdy(across.z)))), vec3(1e-6));
  bvec3 isReal = bvec3((kind.w & 1u) != 0u, (kind.w & 2u) != 0u, (kind.w & 4u) != 0u);
  bvec3 isNear = lessThan(pixels, vec3(edgeWidth));
  bool isEdge = (kind.w & 8u) != 0u || (isReal.x && isNear.x) || (isReal.y && isNear.y) || (isReal.z && isNear.z);

  colourOut = vec4(vec3(colour) / 63.0, float(alpha) / 31.0);
  marksOut = vec4(float(kind.y) / 63.0, isEdge, 0.0, (kind.z & 2u) != 0u ? 0.0 : 1.0 / 255.0);
}`;

/** Outlines and fog, on the finished picture. */
const FINISH = `#version 300 es
precision highp float;
precision highp int;
out vec4 result;
uniform sampler2D colours;
uniform sampler2D marks;
uniform sampler2D depths;
uniform bool hasOutlines;
uniform float outline;      // how many pixels wide; 0: the DS's own, one pixel
uniform bool isOutlineSoft; // the DS's outlines mix with what is behind them
uniform uint outlineColours[8];
uniform bool hasFog;
uniform bool fogsColour;
uniform vec4 fogColour;
uniform float fog[32];
uniform float fogStart;
uniform float fogStep;
uniform float nearest;      // when depth is w: what 1/w was multiplied by, else 0

vec3 five(uint c) { return vec3(c & 31u, (c >> 5) & 31u, (c >> 10) & 31u) / 31.0; }

void main() {
  ivec2 here = ivec2(gl_FragCoord.xy);
  vec4 colour = texelFetch(colours, here, 0);
  vec4 mark = texelFetch(marks, here, 0);
  float depth = texelFetch(depths, here, 0).r;

  if (hasOutlines && mark.g > 0.5) {
    ivec2 last = textureSize(colours, 0) - 1;
    vec3 line = five(outlineColours[int(mark.r * 63.0 + 0.49) >> 3]);
    // a line belongs to the thing in front, where another one (another id) lies behind it
    int reach = outline > 0.0 ? int(ceil(outline)) + 1 : 1;
    float closest = 1e9;
    ivec2 behind = here;
    for (int y = -reach; y <= reach; y++)
      for (int x = -reach; x <= reach; x++) {
        float far = outline > 0.0 ? length(vec2(x, y)) : float(abs(x) + abs(y));
        if (far == 0.0 || far >= closest || far > float(reach)) continue;
        ivec2 there = here + ivec2(x, y);
        if (any(lessThan(there, ivec2(0))) || any(greaterThan(there, last))) continue;
        if (abs(texelFetch(marks, there, 0).r - mark.r) < 0.004) continue;
        if (depth < texelFetch(depths, there, 0).r) {
          closest = far;
          behind = there;
        }
      }
    if (outline > 0.0) colour.rgb = mix(colour.rgb, line, clamp(outline + 0.5 - closest, 0.0, 1.0));
    else if (closest < 2.0) {
      vec4 other = texelFetch(colours, behind, 0);
      colour.rgb = isOutlineSoft && other.a > 0.0 ? mix(other.rgb, line, 17.0 / 32.0) : line;
      if (isOutlineSoft) colour.a = mix(other.a, colour.a, 17.0 / 32.0);
    }
  }

  if (hasFog && mark.a < 0.002) {
    float z = nearest > 0.0 ? nearest / max(1.0 - depth, 1e-7) / 4096.0 : depth;
    float at = (z * 32768.0 - fogStart) / fogStep;
    int i = int(floor(at));
    float amount = at < 0.0 ? fog[0] : i >= 32 ? fog[31] : mix(fog[max(i - 1, 0)], fog[i], fract(at));
    if (amount >= 127.0) amount = 128.0;
    amount /= 128.0;
    colour = vec4(fogsColour ? mix(colour.rgb, fogColour.rgb, amount) : colour.rgb, mix(colour.a, fogColour.a, amount));
  }
  result = colour;
}`;

/** What a pixel remembers while polygons are drawn, for the DS's rules about see-through ones. */
const MARK = {
  /** There is a colour. */
  FILLED: 0x80,
  /** A see-through polygon is on it, whose id (its low five bits) is in the lowest bits. */
  SEE_THROUGH: 0x40,
  /** In the shadow of the volume drawn last. */
  SHADOW: 0x20,
  ID: 0x1f,
} as const;

/** Polygons that can be drawn in one go. */
type Batch = {
  meshes?: MeshDraw[];
  caption?: Caption | undefined;
  bank: Textures;
  first: number;
  count: number;
  image: number;
  palette: number;
  isLines: boolean;
  isSeeThrough: boolean;
  setsDepth: boolean;
  sameDepth: boolean;
  /** See-through ones, whose texture has solid dots too. */
  hasSolid: boolean;
  /** Of see-through ones; -1 for solid ones, whose ids are in the vertices. */
  id: number;
  hasFog: boolean;
  shadow: "none" | "volume" | "shadow";
};

/** When depth is w, 1/w times this is what is kept: nearer things than this are not drawn. */
const NEAREST = 0.05;

export type WorldView = {
  /** Omit the field button beneath a locally opened menu. */
  hiddenButton?: number | undefined;
  /** Pixels for each of the DS's. */
  scale: number;
  /** How many of the DS's pixels are added on each side of its 256. */
  side: number;
  /** For each polygon, 1 to move it right by `side` (WorldParts.moves); nothing moves if left out. */
  moves?: Float32Array | undefined;
  /** Rounds corners to whole pixels and reads textures at pixels' corners, as the DS does: only to compare with it. */
  isSnapped?: boolean;
};

export class World {
  /** The finished picture, `width` x `height`. */
  texture: WebGLTexture | null = null;
  width = 0;
  height = 0;
  readonly textures: Textures;
  /** For measuring: of the last picture. */
  drawCalls = 0;
  vertices = 0;

  private readonly fill;
  private readonly finish;
  private readonly meshFill;
  private readonly meshBuffers;
  private readonly array;
  private readonly buffer;
  private readonly plain;
  private readonly samplers: WebGLSampler[] = [];
  private drawn: WebGLFramebuffer | null = null;
  private finished: WebGLFramebuffer | null = null;
  private targets: WebGLTexture[] = [];
  private data = new ArrayBuffer(STRIDE * 6 * 256);
  private batches: Batch[] = [];
  private guests: readonly Ghost[] = [];
  private readonly atlases = new Map<Ghost, WebGLTexture>();

  constructor(
    private readonly gl: Gl,
    private readonly memory: Memory,
    ink?: Ink,
  ) {
    this.textures = new Textures(gl, memory, ink);
    this.fill = newProgram(gl, VERTEX, FRAGMENT);
    this.meshFill = newProgram(gl, MESH_VERTEX, FRAGMENT);
    this.meshBuffers = new MeshBuffers(gl, this.meshFill);
    this.finish = newProgram(gl, WHOLE, FINISH);
    this.plain = newTexture(gl, gl.RGBA8, 1, 1);
    this.array = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, STRIDE, 0);
    gl.vertexAttribPointer(1, 2, gl.SHORT, false, STRIDE, 16);
    gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, STRIDE, 20);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, STRIDE, 24);
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    gl.bindVertexArray(null);
    const wraps = [gl.CLAMP_TO_EDGE, gl.REPEAT, gl.CLAMP_TO_EDGE, gl.MIRRORED_REPEAT];
    // by how a texture repeats; the second 16 are for sharp letters
    for (let i = 0; i < 32; i++) {
      const sampler = gl.createSampler();
      const filter = i < 16 ? gl.NEAREST : gl.LINEAR;
      gl.samplerParameteri(sampler, gl.TEXTURE_MIN_FILTER, filter);
      gl.samplerParameteri(sampler, gl.TEXTURE_MAG_FILTER, filter);
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_S, wraps[(i & 1) | ((i >> 1) & 2)] ?? gl.REPEAT);
      gl.samplerParameteri(sampler, gl.TEXTURE_WRAP_T, wraps[((i >> 1) & 1) | ((i >> 2) & 2)] ?? gl.REPEAT);
      this.samplers.push(sampler);
    }
  }

  private resize(width: number, height: number) {
    const { gl } = this;
    if (width === this.width && height === this.height) return;
    for (const old of [...this.targets, this.texture]) gl.deleteTexture(old);
    this.drawn ??= gl.createFramebuffer();
    this.finished ??= gl.createFramebuffer();
    this.width = width;
    this.height = height;
    const [colours, marks] = [
      newTexture(gl, gl.RGBA8, width, height),
      newTexture(gl, gl.RGBA8, width, height),
    ];
    const depths = newTexture(gl, gl.DEPTH24_STENCIL8, width, height);
    this.targets = [colours, marks, depths];
    this.texture = newTexture(gl, gl.RGBA8, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawn);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colours, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, marks, 0);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.TEXTURE_2D, depths, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.finished);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
  }

  /** A changed roster invalidates the field picture. Reordering guests only changes their palette slots. */
  showGuests(guests: readonly Ghost[]) {
    const count = Math.min(guests.length, 30);
    if (count === this.guests.length && this.guests.every((guest, i) => guest === guests[i])) return false;
    const { gl, atlases } = this;
    this.guests = guests.slice(0, count);
    for (const [guest, atlas] of atlases) {
      if (this.guests.includes(guest)) continue;
      gl.deleteTexture(atlas);
      atlases.delete(guest);
    }
    for (const guest of this.guests) {
      if (atlases.has(guest)) continue;
      const model = new GhostModel(gl);
      model.show(guest);
      this.render(model.polygons, { scale: 1, side: 0, isSnapped: true }, [], model.textures);
      // Only the top-left 192 x 80 of the game's capture contains the three poses.
      const atlas = newTexture(gl, gl.RGBA8, 192, 80);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 0, 192 - 80, 192, 80);
      atlases.set(guest, atlas);
      model.textures.dispose();
    }
    return true;
  }

  private guestAtlas(bank: Textures, palette: number) {
    if (bank !== this.textures || palette < 0x1f00) return;
    const guest = this.guests[palette - 0x1f00];
    return guest && this.atlases.get(guest);
  }

  /** Draws the polygons into `texture`. */
  draw(polygons: Polygons, view: WorldView, ghosts: readonly GhostModel[] = []) {
    this.render(polygons, view, ghosts);
  }

  private render(polygons: Polygons, view: WorldView, ghosts: readonly GhostModel[], guest?: Textures) {
    const { gl, memory, finish } = this;
    this.resize((256 + 2 * view.side) * view.scale, 192 * view.scale);
    // Guest captures use textures, blending and outlines on a transparent background without field fog.
    const control = guest ? 0x29 : (memory.main.registers.halves[0x60 >> 1] ?? 0);
    const bits = this.build(polygons, view, (control & 1) !== 0, ghosts, guest ?? this.textures);

    const table = (address: number) => address - 0x04000330;
    const clear = guest ? 0 : (memory.tables.words[table(0x04000350) >> 2] ?? 0);
    const clearDepth = guest ? 0x7fff : (memory.tables.halves[table(0x04000354) >> 1] ?? 0) & 0x7fff;
    const isW = (polygons.mode & 2) !== 0;
    const channel = (word: number, i: number) => ((word >> (i * 5)) & 31) / 31;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.drawn);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.CULL_FACE);
    gl.colorMask(true, true, true, true);
    gl.depthMask(true);
    gl.stencilMask(0xff);
    const clearAlpha = channel(clear >> 16, 0);
    gl.clearBufferfv(gl.COLOR, 0, [channel(clear, 0), channel(clear, 1), channel(clear, 2), clearAlpha]);
    gl.clearBufferfv(gl.COLOR, 1, [((clear >> 24) & 63) / 63, 0, 0, clear & 0x8000 ? 0 : 1 / 255]);
    const far = isW
      ? Math.max(0, 1 - (NEAREST * 4096) / (clearDepth * 512 + 511))
      : (clearDepth * 512 + 511) / 0xffffff;
    gl.clearBufferfi(gl.DEPTH_STENCIL, 0, far, clearAlpha > 0 ? MARK.FILLED : 0);

    this.drawCalls = 0;
    if (this.batches.length) {
      for (const fill of [this.meshFill, this.fill]) {
        gl.useProgram(fill.program);
        gl.uniform1i(fill.at("isHighlight"), (control >> 1) & 1);
        gl.uniform1i(
          fill.at("leastAlpha"),
          control & 4 ? (memory.tables.halves[table(0x04000340) >> 1] ?? 0) & 31 : 0,
        );
        const outline = outlineWidth(view.scale);
        gl.uniform1f(fill.at("edgeWidth"), outline > 0 ? outline + 1.5 : 1);
        gl.uniform1uiv(
          fill.at("toon"),
          Uint32Array.from(
            memory.tables.halves.subarray(table(0x04000380) >> 1, (table(0x04000380) >> 1) + 32),
          ),
        );
        if (fill === this.meshFill)
          gl.uniform3f(
            fill.at("view"),
            256 + view.side * 2,
            view.isSnapped ? 1 : 0,
            isW ? 2 * NEAREST * 4096 : 0,
          );
      }
      gl.bindVertexArray(this.array);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      if (bits.length) gl.bufferData(gl.ARRAY_BUFFER, bits, gl.STREAM_DRAW);
      gl.activeTexture(gl.TEXTURE0);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.STENCIL_TEST);
      this.drawBatches((control & 8) !== 0, view.scale >= 2, clearAlpha > 0);
      gl.disable(gl.STENCIL_TEST);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindSampler(0, null);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.finished);
    gl.useProgram(finish.program);
    ["colours", "marks", "depths"].forEach((name, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.targets[i] ?? null);
      gl.uniform1i(finish.at(name), i);
    });
    const { halves, bytes } = memory.tables;
    const edges = guest ? new Uint32Array(8).fill(0x18c8) : halves.subarray(0, 8);
    const fogColour = memory.tables.words[table(0x04000358) >> 2] ?? 0;
    const fogTable = bytes.subarray(table(0x04000360), table(0x04000360) + 32);
    gl.uniform1i(finish.at("hasOutlines"), (control >> 5) & 1);
    gl.uniform1f(finish.at("outline"), outlineWidth(view.scale));
    gl.uniform1i(finish.at("isOutlineSoft"), (control >> 4) & 1);
    gl.uniform1uiv(finish.at("outlineColours"), Uint32Array.from(edges));
    gl.uniform1i(finish.at("hasFog"), (control >> 7) & 1);
    gl.uniform1i(finish.at("fogsColour"), control & 0x40 ? 0 : 1);
    gl.uniform4f(
      finish.at("fogColour"),
      channel(fogColour, 0),
      channel(fogColour, 1),
      channel(fogColour, 2),
      channel(fogColour >> 16, 0),
    );
    gl.uniform1fv(
      finish.at("fog"),
      Float32Array.from(fogTable, (v) => v & 127),
    );
    gl.uniform1f(finish.at("fogStart"), (halves[table(0x0400035c) >> 1] ?? 0) & 0x7fff);
    gl.uniform1f(finish.at("fogStep"), Math.max(1e-3, 0x400 / (1 << ((control >> 8) & 15))));
    gl.uniform1f(finish.at("nearest"), isW ? NEAREST : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.activeTexture(gl.TEXTURE0);
  }

  /** Writes the triangles for the graphics card and sorts them into batches. */
  private build(
    polygons: Polygons,
    view: WorldView,
    hasTextures: boolean,
    ghosts: readonly GhostModel[],
    bank: Textures,
  ): Uint8Array {
    this.batches.length = 0;
    this.vertices = 0;
    const count = ghosts.reduce((sum, ghost) => sum + ghost.polygons.count, polygons.count);
    if (this.data.byteLength < count * 12 * STRIDE) this.data = new ArrayBuffer(count * 12 * STRIDE);
    const isW = (polygons.mode & 2) !== 0;
    bank.begin(view.scale);
    this.append(polygons, view, hasTextures, isW, bank);
    for (const ghost of ghosts) {
      ghost.textures.begin(view.scale);
      this.append(ghost.polygons, view, hasTextures, isW, ghost.textures);
    }
    // Every solid surface must write the viewer's depth before blending starts.
    if (ghosts.length) this.batches.sort((a, b) => Number(a.isSeeThrough) - Number(b.isSeeThrough));
    return new Uint8Array(this.data, 0, this.vertices * STRIDE);
  }

  private append(polygons: Polygons, view: WorldView, hasTextures: boolean, isW: boolean, bank: Textures) {
    const { batches } = this;
    const floats = new Float32Array(this.data);
    const shorts = new Int16Array(this.data);
    const bytes = new Uint8Array(this.data);
    const moves = bank === this.textures ? view.moves : undefined;
    const words = hasTextures && bank === this.textures ? bank.captions(polygons) : undefined;
    const { positions, colours, coordinates, corners, attributes, textures, palettes, places } = polygons;
    const total = 256 + 2 * view.side;
    let n = this.vertices;

    /** One corner; `edges`: which sides of the triangle are the polygon's own. */
    const put = (
      v: number,
      reach: Reach,
      i: number,
      marks: readonly [number, number, number, number],
      edges: number,
    ) => {
      const [left, top, width, height] = polygons.viewports[places[i] ?? 0] ?? [0, 0, 256, 192];
      let x = positions[v * 4] ?? 0;
      let y = positions[v * 4 + 1] ?? 0;
      const w = positions[v * 4 + 3] ?? 0;
      const caption = words?.get(i);
      if (caption) {
        if (coordinates[v * 2] === 256) x += ((caption.width - 16) * 2 * w) / width;
        if (coordinates[v * 2 + 1] === 256) y -= ((caption.height - 16) * 2 * w) / height;
      }
      if (view.isSnapped && w > 0) {
        x = (((Math.floor(((x + w) * width) / (2 * w)) + 0.49) * 2) / width - 1) * w;
        y = (1 - ((Math.floor(((w - y) * height) / (2 * w)) + 0.49) * 2) / height) * w;
      }
      if (reach === Reach.PANEL && Math.abs(x) >= w - w / 64 - 1) x = Math.sign(x) * w;
      else if (reach !== Reach.STRETCHED)
        x = (x * width + w * (2 * (left + (moves?.[i] ?? 0) * view.side) + width - 256)) / total;
      const f = (n * STRIDE) >> 2;
      floats[f] = x;
      floats[f + 1] = (y * height + w * (192 - height - 2 * top)) / 192;
      floats[f + 2] = isW ? w - 2 * NEAREST * 4096 : (positions[v * 4 + 2] ?? 0);
      floats[f + 3] = w;
      shorts[f * 2 + 8] = coordinates[v * 2] ?? 0;
      shorts[f * 2 + 9] = coordinates[v * 2 + 1] ?? 0;
      const b = n * STRIDE + 20;
      for (let k = 0; k < 3; k++) {
        const c = colours[v * 4 + k] ?? 0;
        bytes[b + k] = c && c * 8 + 7; // so that halfway between two steps is there too
      }
      bytes[b + 3] = marks[3];
      bytes[b + 4] = marks[0];
      bytes[b + 5] = marks[1];
      bytes[b + 6] = marks[2];
      bytes[b + 7] = edges;
      n++;
    };

    const isThrough = (i: number) => {
      const [attribute = 0, image = 0] = [attributes[i], textures[i]];
      const alpha = (attribute >> 16) & 31;
      if ((alpha > 0 && alpha < 31) || hasLevels(image)) return true;
      const palette = palettes[i] ?? 0;
      return hasTextures && !this.guestAtlas(bank, palette) && bank.isLetter(image, palette);
    };
    /** Solid polygons first, then the see-through ones, as they were sent. */
    const [solid, through]: [number[], number[]] = [[], []];
    for (let i = 0; i < polygons.count; i++) (isThrough(i) ? through : solid).push(i);

    for (const [k, i] of [...solid, ...through].entries()) {
      if (bank === this.textures && i === view.hiddenButton) continue;
      const attribute = attributes[i] ?? 0;
      const image = textures[i] ?? 0;
      const isTextured = hasTextures && formatOf(image) !== 0;
      const alpha = (attribute >> 16) & 31;
      const how = (attribute >> 4) & 3;
      const id = (attribute >> 24) & 63;
      const isSeeThrough = k >= solid.length;
      const hasFog = (attribute & POLYGON.FOG) !== 0;
      const caption = words?.get(i);
      if (caption === null) continue;
      const batch: Batch = {
        caption,
        bank,
        first: n,
        count: 0,
        image: isTextured ? image : 0,
        palette: isTextured ? (palettes[i] ?? 0) : 0,
        isLines: alpha === 0,
        isSeeThrough,
        setsDepth: !isSeeThrough || (attribute & POLYGON.SETS_DEPTH) !== 0,
        sameDepth: (attribute & POLYGON.SAME_DEPTH) !== 0,
        hasSolid: isSeeThrough && (alpha === 31 || alpha === 0),
        id: isSeeThrough ? id : -1,
        hasFog: isSeeThrough && hasFog,
        shadow: how !== 3 ? "none" : id === 0 ? "volume" : "shadow",
      };
      const last = batches.at(-1);
      const merge = last && batch.shadow === "none" && isSame(last, batch);
      const mesh = polygons.meshes[i];
      if (mesh) {
        // Keep all solid texels of a run ahead of its translucent passes.
        if (merge && last.meshes) last.meshes.push(mesh);
        else {
          batch.meshes = [mesh];
          batches.push(batch);
        }
        continue;
      }
      const marks = [how, id, (isTextured ? 1 : 0) | (hasFog ? 2 : 0), alpha === 0 ? 31 : alpha] as const;
      const [a = 0, b = 0, c = 0, d = 0] = corners.subarray(i * 4, i * 4 + 4);
      const reach = view.side > 0 ? reachOf(polygons, i) : Reach.PLAIN;
      if (batch.isLines) {
        // (two empty lines more for four corners: the shader counts vertices by threes)
        const round = d === NO_CORNER ? [a, b, c, a] : [a, b, c, d, a, a, a];
        for (let k = 0; k + 1 < round.length; k++)
          for (const v of [round[k] ?? 0, round[k + 1] ?? 0]) put(v, reach, i, marks, 8);
      } else {
        const isTriangle = d === NO_CORNER;
        put(a, reach, i, marks, isTriangle ? 7 : 5);
        put(b, reach, i, marks, isTriangle ? 7 : 5);
        put(c, reach, i, marks, isTriangle ? 7 : 5);
        if (!isTriangle) {
          put(a, reach, i, marks, 3);
          put(c, reach, i, marks, 3);
          put(d, reach, i, marks, 3);
        }
      }
      batch.count = n - batch.first;
      if (merge && !last.meshes) last.count += batch.count;
      else batches.push(batch);
    }
    this.vertices = n;
  }

  private drawBatches(blends: boolean, isSharp: boolean, isAllFilled: boolean) {
    const { gl } = this;
    let fill = this.fill; // render leaves the immediate program and its array bound
    const draw = (batch: Batch) => {
      if (!batch.meshes) {
        gl.drawArrays(batch.isLines ? gl.LINES : gl.TRIANGLES, batch.first, batch.count);
        this.drawCalls++;
        return;
      }
      let total = 0;
      for (const mesh of batch.meshes) {
        const count = this.meshBuffers.bind(mesh, !!batch.image, batch.isLines);
        if (batch.isLines) gl.drawElements(gl.LINES, count, gl.UNSIGNED_INT, 0);
        else gl.drawArrays(gl.TRIANGLES, 0, count);
        this.drawCalls++;
        total += count;
      }
      if (!batch.count) this.vertices += total;
      batch.count = total;
    };
    /** Overwrites pixels, and marks them as `mark`. */
    const solid = (mark: number) => {
      gl.disable(gl.BLEND);
      gl.stencilFunc(gl.ALWAYS, mark, 0xff);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    };
    /** Both pictures (colours and marks), only the colours, or neither. */
    const writes = (what: "all" | "colour" | "nothing") => {
      gl.colorMask(what !== "nothing", what !== "nothing", what !== "nothing", what !== "nothing");
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, what === "colour" ? gl.NONE : gl.COLOR_ATTACHMENT1]);
    };
    let isInVolume = false;
    let opaque = false;
    gl.polygonOffset(0, -512);
    for (const batch of this.batches) {
      const { image, meshes } = batch;
      const program = meshes ? this.meshFill : this.fill;
      if (fill !== program) {
        fill = program;
        gl.useProgram(fill.program);
        if (!meshes) gl.bindVertexArray(this.array);
      }
      const atlas = this.guestAtlas(batch.bank, batch.palette);
      const kept = image && !atlas ? batch.bank.get(image, batch.palette, batch.caption) : undefined;
      gl.bindTexture(gl.TEXTURE_2D, atlas ?? kept?.texture ?? this.plain);
      gl.bindSampler(0, this.samplers[((image >> 16) & 15) + (kept?.isLetter ? 16 : 0)] ?? null);
      gl.uniform4f(
        fill.at("piece"),
        widthOf(image),
        heightOf(image),
        atlas ? image & 255 : -1,
        (image >> 8) & 255,
      );
      gl.uniform1i(fill.at("isSmooth"), !atlas && isSharp && hasLevels(image) ? 1 : 0);
      gl.uniform1i(fill.at("part"), 0);
      gl.depthMask(batch.setsDepth);
      gl.depthFunc(batch.sameDepth ? gl.LEQUAL : gl.LESS);
      if (batch.sameDepth) gl.enable(gl.POLYGON_OFFSET_FILL);
      else gl.disable(gl.POLYGON_OFFSET_FILL);
      // Consecutive opaque meshes share their blend, stencil and output state.
      const wasOpaque = opaque;
      opaque = !batch.isSeeThrough && batch.shadow !== "volume";

      if (batch.shadow === "volume") {
        // draws nothing: marks the pixels whose own depth lies inside the volume
        if (!isInVolume) {
          gl.stencilMask(MARK.SHADOW);
          gl.clearBufferiv(gl.STENCIL, 0, [0]);
        }
        isInVolume = true;
        writes("nothing");
        gl.depthMask(false);
        gl.stencilMask(MARK.SHADOW);
        gl.stencilFunc(gl.ALWAYS, MARK.SHADOW, 0xff);
        gl.stencilOp(gl.KEEP, gl.REPLACE, gl.KEEP);
        draw(batch);
        gl.stencilMask(0xff);
        continue;
      }
      isInVolume = false;
      if (!batch.isSeeThrough) {
        if (!wasOpaque) {
          writes("all");
          solid(MARK.FILLED);
        }
        draw(batch);
        continue;
      }

      const mark = MARK.FILLED | MARK.SEE_THROUGH | (batch.id & MARK.ID);
      if (batch.shadow === "none") {
        if (batch.hasSolid) {
          // the solid pixels of a see-through polygon are drawn like any other solid ones
          gl.uniform1i(fill.at("part"), 1);
          gl.depthMask(true);
          writes("all");
          solid(MARK.FILLED);
          draw(batch);
          gl.depthMask(batch.setsDepth);
        }
        gl.uniform1i(fill.at("part"), 2);
      }
      if (batch.shadow === "none" && !isAllFilled) {
        writes("colour");
        // on nothing, a see-through pixel keeps its own colour and alpha
        gl.disable(gl.BLEND);
        gl.stencilFunc(gl.GREATER, mark, MARK.FILLED);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
        draw(batch);
      }
      writes("all");
      // on something, it is blended; but not twice by polygons with one id
      gl.enable(gl.BLEND);
      gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
      if (blends) gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
      else gl.blendFuncSeparate(gl.ONE, gl.ZERO, gl.ONE, gl.ONE);
      if (batch.shadow === "shadow") gl.stencilFunc(gl.EQUAL, mark | MARK.SHADOW, MARK.SHADOW);
      else gl.stencilFunc(gl.NOTEQUAL, mark, MARK.FILLED | MARK.SEE_THROUGH | MARK.ID);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      draw(batch);
    }
    writes("all");
    gl.depthMask(true);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }
}

/** Outlines are half a DS pixel wide when the picture is sharper than the DS's. */
const outlineWidth = (scale: number) => (scale < 2 ? 0 : Math.max(1, scale / 2));

const isSame = (a: Batch, b: Batch) =>
  a.bank === b.bank &&
  a.caption === b.caption &&
  a.image === b.image &&
  a.palette === b.palette &&
  a.isLines === b.isLines &&
  a.isSeeThrough === b.isSeeThrough &&
  a.setsDepth === b.setsDepth &&
  a.sameDepth === b.sameDepth &&
  a.hasSolid === b.hasSolid &&
  a.id === b.id &&
  a.hasFog === b.hasFog &&
  a.shadow === b.shadow;
