/** Place scene entries in submission order, using 12 fractional bits for positions. */
import {
  FADE,
  GLYPH,
  MESSAGE,
  MODEL_CONFIG,
  NPC_PIECE,
  QUAD,
  SKY,
  SPRITE,
  TRIANGLE,
  WINDOW,
} from "@dqix/wire/commands";
import { MODEL } from "@dqix/wire/model";
import type { Drawing, ModelDraw } from "@dqix/wire/model/drawing";
import { ModelPlayer } from "@dqix/wire/model/player";
import { JOINT_WORDS, type Mesh, type MeshDraw, meshOf, NO_CORNER, signed, tenth } from "./mesh.ts";

export { NO_CORNER } from "./mesh.ts";

/** Bits of a polygon's `attributes` that others need. */
export const POLYGON = {
  FOG: 1 << 15,
  SHOWS_BEYOND_FAR: 1 << 12,
  SETS_DEPTH: 1 << 11,
  SAME_DEPTH: 1 << 14,
} as const;

type Matrix = Int32Array;
const identity = () => Int32Array.of(4096, 0, 0, 0, 0, 4096, 0, 0, 0, 0, 4096, 0, 0, 0, 0, 4096);

const fifth = (word: number, i: number) => (word >> (i * 5)) & 31;

function grown<T extends Int32Array | Uint32Array | Uint8Array | Int16Array | Uint16Array>(old: T): T {
  const bigger = new (old.constructor as new (length: number) => T)(old.length * 2);
  bigger.set(old);
  return bigger;
}

/** The polygons of one 3D picture, in the order the game sent them. */
export class Polygons {
  /** Each entry is either an immediate polygon or one complete mesh. */
  readonly meshes: (MeshDraw | undefined)[] = [];
  vertexCount = 0;
  /** x, y, z, w of each immediate vertex, before the division by w. */
  positions = new Int32Array(4 * 256);
  /** Red, green, blue (0 to 31) and a spare byte, of each vertex. */
  colours = new Uint8Array(4 * 256);
  /** Where in the texture, in sixteenths of a dot. */
  coordinates = new Int16Array(2 * 256);

  count = 0;
  /** Three or four vertices each; the fourth is 0xffffffff in a triangle. */
  corners = new Uint32Array(4 * 256);
  attributes = new Uint32Array(256);
  textures = new Uint32Array(256);
  palettes = new Uint16Array(256);
  /** Which of `viewports` each is drawn in. */
  places = new Uint16Array(256);
  /** left, top, width, height in the DS's 256 x 192. */
  viewports: [number, number, number, number][] = [];
  /** Counts the pictures. */
  version = 0;
  /** SWAP_BUFFERS' word: bit 0, see-through polygons keep the order they were sent in; bit 1, depth is w. */
  mode = 0;

  clear() {
    this.version++;
    this.vertexCount = this.count = 0;
    this.viewports = [];
    this.meshes.length = 0;
  }

  roomForVertex() {
    if (this.vertexCount * 4 < this.positions.length) return;
    this.positions = grown(this.positions);
    this.colours = grown(this.colours);
    this.coordinates = grown(this.coordinates);
  }

  addMesh(draw: MeshDraw) {
    this.roomForPolygon();
    const i = this.count++;
    this.meshes[i] = draw;
    this.attributes[i] = draw.attributes;
    this.textures[i] = draw.image;
    this.palettes[i] = draw.palette;
  }

  roomForPolygon() {
    if (this.count < this.attributes.length) return;
    this.corners = grown(this.corners);
    this.attributes = grown(this.attributes);
    this.textures = grown(this.textures);
    this.palettes = grown(this.palettes);
    this.places = grown(this.places);
  }
}

type Point = [x: number, y: number, z: number, colour: number, u?: number, v?: number];

export class Geometry {
  readonly polygons = new Polygons();

  private resources: ModelDraw["resources"] | undefined;
  private readonly player = new ModelPlayer((id) => this.resources?.get(id));
  private readonly matrices = this.player.matrices;
  private get material() {
    return this.player.material;
  }
  private readonly projection = identity();
  private readonly savedProjection = identity();
  private readonly clip = identity();
  private lights = new Int32Array(20);
  // NPC pieces specify only X and Y. Their plane is the last submitted
  // depth, often the final vertex of an unrelated model.
  private depth = 0;
  private viewport: [number, number, number, number] = [0, 0, 256, 192];
  private isViewportNew = true;
  run({ drawing, models }: Drawing): Polygons {
    this.polygons.clear();
    this.isViewportNew = true;
    for (let i = 0; i < drawing.length; ) {
      const word = drawing[i] ?? 0;
      if ((word & 0xff) === MODEL) {
        const model = models.get(i);
        if (!model) throw Error("Missing MODEL resources");
        this.resources = model.resources;
        this.player.draw(model.record, this.drawPart);
      } else this.entry(word, drawing, i);
      i += 1 + (word >>> 8);
    }
    this.resources = undefined;
    return this.polygons;
  }

  private readonly drawPart = ({ data }: { data: Uint8Array }) => this.drawMesh(meshOf(data));

  private joint(slot: number) {
    return this.matrices.slots[slot] ?? this.matrices.current;
  }

  /** Each instance shares its mesh and snapshots its matrices, lights and material. */
  private drawMesh(mesh: Mesh) {
    const matrices = new Int32Array(mesh.joints.length * JOINT_WORDS);
    let at = 0;
    for (const joint of mesh.joints) {
      const { position, normal } = this.joint(joint.slot);
      project(this.clip, position, this.projection, joint.scale);
      matrices.set(this.clip, at);
      for (let i = 0; i < 9; i++) matrices[at + 16 + i + Math.floor(i / 3)] = at0(normal, i);
      at += JOINT_WORDS;
    }
    const { diffuse, specular } = this.material;
    this.polygons.addMesh({
      mesh,
      matrices,
      attributes: this.material.polygon >>> 0,
      image: this.material.texture >>> 0,
      palette: this.material.palette & 0x1fff,
      viewport: this.viewport,
      material: Int32Array.of(
        diffuse & 0x7fff,
        (diffuse >>> 16) & 0x7fff,
        specular & 0xffff,
        (specular >>> 16) & 0x7fff,
      ),
      texture: this.material.textureMatrix?.slice() ?? IDENTITY,
      lights: this.lights,
      shine: SHINE,
    });

    this.depth = mesh.vertices.at(-1)?.z ?? this.depth;
    if (mesh.slot >= 0) this.matrices.restore(mesh.slot);
    if (mesh.scale) this.matrices.scale(...mesh.scale);
  }

  private entry(header: number, raw: Uint32Array, at: number) {
    const m = this.matrices;
    const arg = (i: number) => raw[at + i] ?? 0;
    const a = arg(1),
      b = arg(2),
      c = arg(3);
    switch (header) {
      case MODEL_CONFIG: {
        this.projection.set(raw.subarray(at + 1, at + 17));
        m.mode = 2;
        const view = raw.subarray(at + 17, at + 29);
        m.current.position.set(view);
        m.current.normal.set(view);
        this.lights = new Int32Array(20);
        for (let i = 0; i < 4; i++) {
          const word = arg(29 + i),
            colour = arg(33 + i);
          this.light(word >>> 30, tenth(word, 0), tenth(word, 1), tenth(word, 2));
          this.lights[16 + (colour >>> 30)] = colour & 0x7fff;
        }
        this.setViewport(arg(37));
        break;
      }
      case 0x150:
        this.polygons.mode = a & 3;
        break;
      case 0x160:
        this.setViewport(a);
        break;
      case TRIANGLE:
      case QUAD: {
        const point = (i: number): Point => [arg(i) | 0, arg(i + 1) | 0, arg(i + 2) | 0, b];
        this.polygon(a, 0x900000, 0, point(3), point(6), point(9), header === QUAD ? point(12) : undefined);
        break;
      }
      case SKY:
        this.sky(raw, at);
        break;
      case FADE: {
        this.place(0, 0, a === 2 ? -0x80000 : 0, 256 << 12, 192 << 12, 0);
        const pass = (alpha: number) =>
          this.polygon(
            (a === 0 ? 0x3a0080c0 : 0xc0) | (alpha << 16),
            0x900000,
            0,
            [4096, 4096, 0, b],
            [-4096, 4096, 0, b],
            [-4096, -4096, 0, b],
            [4096, -4096, 0, b],
          );
        pass(c);
        if (!a && c === 31) pass(0);
        m.pop();
        break;
      }
      case MESSAGE:
        this.message(0, 116, 0, 256, 128, 0x6e500000 | a, b, 0x7fff, 31, 0);
        break;
      case GLYPH:
        this.message(
          a,
          b,
          c,
          16,
          16,
          0x6c900000 | (arg(4) >>> 3),
          arg(5),
          arg(6),
          arg(7),
          Math.max(0, Math.min(16, (arg(8) | 0) - (b | 0))),
        );
        break;
      case SPRITE: {
        const style = arg(4),
          format = style & 65535,
          w = c & 15,
          h = (c >> 4) & 15;
        const image = (a >>> 3) | (format << 26) | (w << 20) | (h << 23) | ((style >>> 16) << 29);
        this.place(((c >>> 16) & 255) << 12, (c >>> 24) << 12, 0, 32768 << w, 32768 << h);
        this.tile(
          0x80c0 | (arg(5) << 24) | ((arg(6) & 31) << 16),
          image,
          b >>> (format === 2 ? 3 : 4),
          arg(7),
          0,
          128 << w,
          0,
          128 << h,
        );
        m.pop();
        break;
      }
      case NPC_PIECE: {
        const style = arg(4),
          position = arg(5),
          dimensions = arg(6),
          bounds = arg(7);
        const w = dimensions & 65535,
          h = dimensions >>> 16,
          x = position & 65535,
          y = position >>> 16;
        const flipX = style & 0x20000,
          flipY = style & 0x40000;
        this.place(
          (flipX ? (bounds & 65535) - w - x : x) << 12,
          (flipY ? (bounds >>> 16) - h - y : y) << 12,
          0,
          w << 12,
          h << 12,
        );
        this.tile(
          c,
          a,
          b,
          style,
          flipX ? w << 4 : 0,
          flipX ? 0 : w << 4,
          flipY ? 0 : h << 4,
          flipY ? h << 4 : 0,
          this.depth,
        );
        m.pop();
        break;
      }
      case WINDOW:
        this.window(raw, at);
        break;
      default:
        if (m.mode !== 0 || header === 0x110) m.command(raw, at);
        else if (header === 0x11 || header === 0x113) this.savedProjection.set(this.projection);
        else if (header === 0x112 || header === 0x114) this.projection.set(this.savedProjection);
        else if (header === 0x15) this.projection.set(IDENTITY);
        else if (header === 0x1016) this.projection.set(raw.subarray(at + 1, at + 17));
    }
  }

  private setViewport(word: number) {
    const [left, bottom, right, top] = [word & 255, (word >> 8) & 255, (word >> 16) & 255, word >>> 24];
    this.viewport = [left, 191 - top, right - left + 1, top - bottom + 1];
    this.isViewportNew = true;
  }

  private place(x: number, y: number, z: number, w: number, h: number, depth = 4096) {
    this.matrices.push();
    this.matrices.translate(x, y, z);
    this.matrices.scale(w, h, depth);
  }

  private tile(
    attributes: number,
    image: number,
    palette: number,
    colour: number,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    z = 0,
    height = 4096,
  ) {
    this.polygon(
      attributes,
      image,
      palette,
      [0, height, z, colour, u0, v0],
      [4096, height, z, colour, u1, v0],
      [4096, 0, z, colour, u1, v1],
      [0, 0, z, colour, u0, v1],
    );
  }

  // Scroll clips both the texture and the unit quad at its top edge.
  private message(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    image: number,
    palette: number,
    colour: number,
    alpha: number,
    hidden: number,
  ) {
    this.place(x << 12, y << 12, (z + 1024) << 12, 4096, 4096);
    this.place(0, h << 12, 0, 4096, -4096);
    this.place(0, 0, 0, w << 12, h << 12);
    this.tile(
      0x3e0000c0 | (alpha << 16),
      image,
      palette >>> 4,
      colour,
      0,
      w << 4,
      hidden << 4,
      h << 4,
      0,
      (4096 * (h - hidden)) / h,
    );
    this.matrices.pop(3);
  }

  private window(raw: Uint32Array, at: number) {
    const pixel = 4096,
      x = raw[at + 1] ?? 0,
      y = raw[at + 2] ?? 0,
      w = raw[at + 3] ?? 0,
      h = raw[at + 4] ?? 0,
      mask = raw[at + 6] ?? 0;
    this.place(x + 3 * pixel, y + 3 * pixel, 0x400000, w - 6 * pixel, h - 6 * pixel);
    this.polygon(
      0x3b1200c0,
      0x20030000,
      0,
      [0, 0, 0, 0],
      [4096, 0, 0, 0],
      [4096, 4096, 0, 0],
      [0, 4096, 0, 0],
    );
    this.matrices.pop();
    if (!mask) return;
    // Stretch the six inner pixels of each edge, snapping its origin to
    // a whole pixel while retaining fractional scale as the window closes.
    const stretch = (length: number) => Math.trunc(Math.fround(Math.fround(length - 8 * pixel) / 6));
    const sx = stretch(w),
      sy = stretch(h);
    const left = x - pixel,
      right = x + w - 7 * pixel,
      middle = x + 3 * pixel - (sx & ~4095);
    const top = y - pixel,
      bottom = y + h - 7 * pixel,
      centre = y + 3 * pixel - (sy & ~4095);

    const place = (i: number, u: number, v: number, width = 4096, height = 4096) => {
      if (!(mask & (1 << i))) return;
      this.place(u, v, 0x400000, width, height);
      this.place(0, 32768, 0, 4096, -4096);
      this.place(0, 0, 0, 32768, 32768);
      this.tile(
        0x1f80c0,
        0x2c000000 | ((raw[at + 7 + 2 * i] ?? 0) >>> 3),
        (raw[at + 8 + 2 * i] ?? 0) >>> 4,
        raw[at + 5] ?? 0,
        0,
        128,
        0,
        128,
      );
      this.matrices.pop(3);
    };
    place(0, left, top);
    place(1, middle, top, sx);
    place(2, right, top);
    place(3, right, centre, 4096, sy);
    place(4, right, bottom);
    place(5, middle, bottom, sx);
    place(6, left, bottom);
    place(7, left, centre, 4096, sy);
  }

  // The shorter half of the sky reaches only part of the outer colour.
  private sky(raw: Uint32Array, at: number) {
    const colours = raw[at + 1] ?? 0;
    const scale = ((raw[at + 2] ?? 0) | 0) / 4096;
    const center = (raw[at + 3] ?? 0) | 0;
    const fraction = Math.min(center, 4096 - center) / 4096;
    let outer = 0,
      inner = 0,
      edge = 0;
    for (let shift = 0; shift <= 10; shift += 5) {
      const a = (colours >>> shift) & 31;
      const b = (colours >>> (shift + 16)) & 31;
      const middle = Math.trunc(b * scale);
      const delta = Math.fround(2 * (a - b) * scale);
      outer |= Math.trunc(a * scale) << shift;
      inner |= middle << shift;
      edge |= ((middle + Math.trunc(Math.fround(delta * fraction))) & 255) << shift;
    }
    const bottom = (center >= 2048 ? edge : outer) & 65535;
    const top = (center >= 2048 ? outer : edge) & 65535;

    this.place(0, 0, -4194304, 1048576, 786432);
    const band = (y: number, a: number, next: number, b: number) =>
      this.polygon(
        0x1f00c0,
        0,
        0,
        [0, y, 4096, a],
        [4096, y, 4096, a],
        [4096, next, 4096, b],
        [0, next, 4096, b],
      );
    band(4096, bottom, signed(center, 16), inner);
    band(signed(center, 16), inner, 0, top);
    this.matrices.pop();
  }

  private light(number: number, x: number, y: number, z: number) {
    const m = this.matrices.current.normal;
    const along = (i: number) => direction(m, x, y, z, i);
    this.lights[number * 4 + 0] = signed(-along(0), 11);
    this.lights[number * 4 + 1] = signed(-along(1), 11);
    this.lights[number * 4 + 2] = signed(-along(2), 11);
    const facing = 512 - along(2);
    this.lights[number * 4 + 3] = facing === 0 ? 0 : Math.trunc((1 << 18) / facing);
  }

  private vertex([x, y, z, colour, u = 0, v = 0]: Point) {
    this.depth = z;
    const m = this.clip,
      out = this.polygons;
    out.roomForVertex();
    const i = out.vertexCount++;
    for (let k = 0; k < 4; k++)
      out.positions[i * 4 + k] = fixed(
        x * at0(m, k) + y * at0(m, 4 + k) + z * at0(m, 8 + k) + 4096 * at0(m, 12 + k),
      );
    for (let k = 0; k < 3; k++) out.colours[i * 4 + k] = fifth(colour, k);
    out.coordinates[i * 2] = u;
    out.coordinates[i * 2 + 1] = v;
    return i;
  }

  /** Keeps a polygon if the side it shows is one that is drawn. */
  private polygon(
    attributes: number,
    image: number,
    palette: number,
    first: Point,
    second: Point,
    third: Point,
    fourth?: Point,
  ) {
    project(this.clip, this.matrices.current.position, this.projection);
    const a = this.vertex(first),
      b = this.vertex(second),
      c = this.vertex(third),
      d = fourth ? this.vertex(fourth) : NO_CORNER;
    const out = this.polygons;
    const p = out.positions;
    const get = (v: number, i: number) => p[v * 4 + i] ?? 0;
    const [ax, ay, aw] = [get(a, 0) - get(b, 0), get(a, 1) - get(b, 1), get(a, 3) - get(b, 3)];
    const [cx, cy, cw] = [get(c, 0) - get(b, 0), get(c, 1) - get(b, 1), get(c, 3) - get(b, 3)];
    const side =
      get(b, 0) * (ay * cw - aw * cy) + get(b, 1) * (aw * cx - ax * cw) + get(b, 3) * (ax * cy - ay * cx);
    if (side < 0 && !(attributes & 0x80)) return;
    if (side > 0 && !(attributes & 0x40)) return;
    if (!(attributes & POLYGON.SHOWS_BEYOND_FAR))
      for (const v of [a, b, c, d]) if (v !== NO_CORNER && get(v, 2) > get(v, 3)) return;

    if (this.isViewportNew) {
      out.viewports.push(this.viewport);
      this.isViewportNew = false;
    }
    out.roomForPolygon();
    const i = out.count++;
    out.corners[i * 4] = a;
    out.corners[i * 4 + 1] = b;
    out.corners[i * 4 + 2] = c;
    out.corners[i * 4 + 3] = d;
    out.attributes[i] = attributes;
    out.textures[i] = image;
    out.palettes[i] = palette & 0x1fff;
    out.places[i] = out.viewports.length - 1;
  }
}

const IDENTITY = identity(),
  SHINE = new Int32Array(32);
const scaled = (v: number, factor: number | undefined) => (factor === undefined ? v : fixed(v * factor));
const at0 = (m: Matrix, i: number) => m[i] ?? 0;
/** From a product of two fixed-point numbers back to one. */
const fixed = (product: number) => Math.floor(product / 4096);

function direction(m: Matrix, x: number, y: number, z: number, i: number) {
  return signed(fixed(x * at0(m, i) + y * at0(m, 3 + i) + z * at0(m, 6 + i)), 11);
}

/** Affine position rows have an implicit last column of [0, 0, 0, 1]. */
function project(out: Matrix, a: Matrix, b: Matrix, scale?: readonly number[]) {
  for (let row = 0; row < 4; row++) {
    const factor = scale?.[row];
    const x = scaled(at0(a, row * 3), factor),
      y = scaled(at0(a, row * 3 + 1), factor),
      z = scaled(at0(a, row * 3 + 2), factor);
    for (let i = 0; i < 4; i++)
      out[row * 4 + i] =
        fixed(x * at0(b, i) + y * at0(b, 4 + i) + z * at0(b, 8 + i)) + (row === 3 ? at0(b, 12 + i) : 0);
  }
}
