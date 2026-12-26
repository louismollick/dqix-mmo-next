/**
 * Interpret drawing commands in order. Meshes keep their own vertices and take a snapshot of the
 * current registers. Only immediate primitives (windows, sprites, etc.) need corners here.
 *
 * Numbers are the DS's own fixed-point ones (1.0 is 4096), so that a flat window drawn in 3D lands exactly
 * where the game put it.
 */
import { MODEL } from "@dqix/wire/model";
import type { Drawing, ModelDraw } from "@dqix/wire/model/drawing";
import { ModelPlayer } from "@dqix/wire/model/player";
import { DRAW_FROM_MEMORY, MODEL_BOUNDS } from "@dqix/wire/picture";
import {
  JOINT_WORDS,
  type Mesh,
  type MeshDraw,
  meshOf,
  NO_CORNER,
  Primitive,
  signed,
  tenth,
} from "./mesh.ts";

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

/**
 * Runs the 3D chip's commands. Its matrices, lights and materials stay from one picture to the next, as on
 * the DS, so give it each picture's commands once: `run(picture)`.
 */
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
  private readonly texture = identity();
  private readonly clip = identity();
  private isClipOld = true;

  private red = 31;
  private green = 31;
  private blue = 31;
  private z = 0;
  /** Texture coordinates as given, and as they come out of the texture matrix. */
  private rawS = 0;
  private rawT = 0;
  private s = 0;
  private t = 0;
  private attributes = 0;
  private shine = new Int32Array(32);
  private lights = new Int32Array(20);
  private sharedLights = false;

  private viewport: [number, number, number, number] = [0, 0, 256, 192];
  private isViewportNew = true;
  private readonly primitive = new Primitive((a, b, c, d) => this.polygon(a, b, c, d));

  run({ drawing, lists, models }: Drawing): Polygons {
    this.polygons.clear();
    this.isViewportNew = true;
    for (let i = 0; i < drawing.length; ) {
      const word = drawing[i] ?? 0;
      if ((word & 0xff) === MODEL) {
        const model = models.get(i);
        if (!model) throw Error("Missing MODEL resources");
        this.resources = model.resources;
        this.player.draw(model.record, this.drawPart, this.bind);
        this.isClipOld = true;
      } else if ((word & 0xff) === DRAW_FROM_MEMORY) {
        const list = lists.get(drawing[i + 1] ?? 0);
        if (list) this.drawMesh(meshOf(list));
      } else this.command(word & 0xff, drawing, i + 1);
      i += 1 + (word >>> 8);
    }
    this.resources = undefined;
    return this.polygons;
  }

  private readonly drawPart = ({ data }: { data: Uint8Array }) => this.drawMesh(meshOf(data));

  private readonly bind = () => {
    const { diffuse, textureMatrix } = this.material;
    if (diffuse & 0x8000) this.colour(diffuse);
    if (textureMatrix) this.texture.set(textureMatrix);
  };

  private joint(slot: number) {
    return this.matrices.slots[slot] ?? this.matrices.current;
  }

  /** Only the matrix palette and the registers change between instances. */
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
    this.isClipOld = true;
    this.begin(0);
    this.sharedLights = true;
    const { diffuse, specular } = this.material;
    this.polygons.addMesh({
      mesh,
      matrices,
      attributes: this.attributes,
      image: this.material.texture >>> 0,
      palette: this.material.palette & 0x1fff,
      viewport: this.viewport,
      material: Int32Array.of(
        diffuse & 0x7fff,
        (diffuse >>> 16) & 0x7fff,
        specular & 0xffff,
        (specular >>> 16) & 0x7fff,
      ),
      texture: new Int32Array(this.texture),
      inherited: Int32Array.of(this.rawS, this.rawT, this.s, this.t, this.red, this.green, this.blue, 0),
      lights: this.lights,
      shine: this.shine,
    });

    // The following primitive may start with a partial vertex, or inherit
    // colour and coordinates. Only the last writes survive a complete list.
    const last = mesh.vertices.at(-1);
    if (last) this.z = last.z;
    if (mesh.uv !== undefined) this.coordinate(mesh.uv);
    if (mesh.normal) {
      const { word, joint } = mesh.normal;
      const slot = mesh.joints[joint]?.slot ?? -1;
      this.normal(tenth(word, 0), tenth(word, 1), tenth(word, 2), this.joint(slot).normal);
    } else if (mesh.colour !== undefined) this.colour(mesh.colour);
    if (mesh.mapping !== undefined)
      this.normalCoordinate(tenth(mesh.mapping, 0), tenth(mesh.mapping, 1), tenth(mesh.mapping, 2));
    if (mesh.slot >= 0) this.matrices.restore(mesh.slot);
    if (mesh.scale) this.matrices.scale(...mesh.scale);
  }

  private command(command: number, words: Uint32Array, at: number) {
    const word = words[at] ?? 0;
    if (command >= 0x10 && command <= 0x1c) {
      this.isClipOld = true;
      const { mode } = this.matrices;
      if (command === 0x10 || mode === 1 || mode === 2) this.matrices.command(words, at - 1);
      else {
        const matrix = mode === 0 ? this.projection : this.texture;
        if (command === 0x11 || command === 0x13) this.savedProjection.set(matrix);
        if (command === 0x12 || command === 0x14) matrix.set(this.savedProjection);
        if (command === 0x15) matrix.set(IDENTITY);
        if (command === 0x16) matrix.set(words.subarray(at, at + 16));
      }
      return;
    }
    switch (command) {
      case 0x20:
        this.colour(word);
        break;
      case 0x22:
        this.coordinate(word);
        break;
      case 0x23:
        this.vertex(signed(word, 16), word >> 16, signed(words[at + 1] ?? 0, 16));
        break;
      case 0x24:
        this.vertex(tenth(word, 0) * 64, tenth(word, 1) * 64, tenth(word, 2) * 64);
        break;
      case 0x25:
        this.vertex(signed(word, 16), word >> 16, this.z);
        break;
      case 0x29:
      case 0x2a:
      case 0x2b:
      case 0x30:
      case 0x31:
        this.player.command(words, at - 1);
        if (command === 0x30 && word & 0x8000) this.colour(word);
        break;
      case 0x32:
        this.light(word >>> 30, tenth(word, 0), tenth(word, 1), tenth(word, 2));
        break;
      case 0x33:
        this.editLights();
        this.lights[16 + (word >>> 30)] = word & 0x7fff;
        break;
      case 0x34:
        this.shine = new Int32Array(words.subarray(at, at + 32));
        break;
      case MODEL_BOUNDS:
        // The temporary scale is popped without emitting vertices. A later
        // matrix restore can still read the slot, and the empty triangle
        // changes both the current and pending polygon attributes.
        this.player.command(words, at - 1);
        this.begin(0);
        break;
      case 0x40:
        this.begin(word & 3);
        break;
      case 0x50:
        this.polygons.mode = word & 3;
        break;
      case 0x60: {
        const [left, bottom, right, top] = [word & 255, (word >> 8) & 255, (word >> 16) & 255, word >>> 24];
        this.viewport = [left, 191 - top, right - left + 1, top - bottom + 1];
        this.isViewportNew = true;
        break;
      }
    }
  }

  private begin(shape: number) {
    this.primitive.begin(shape);
    this.attributes = this.material.polygon >>> 0;
  }

  // Vertices ------------------------------------------------------------------------------------------

  private colour(word: number) {
    this.red = fifth(word, 0);
    this.green = fifth(word, 1);
    this.blue = fifth(word, 2);
  }

  // Most meshes in a scene share the same four lights.
  private editLights() {
    if (this.sharedLights) this.lights = this.lights.slice();
    this.sharedLights = false;
  }

  private light(number: number, x: number, y: number, z: number) {
    this.editLights();
    const m = this.matrices.current.normal;
    const along = (i: number) => direction(m, x, y, z, i);
    this.lights[number * 4 + 0] = signed(-along(0), 11);
    this.lights[number * 4 + 1] = signed(-along(1), 11);
    this.lights[number * 4 + 2] = signed(-along(2), 11);
    const facing = 512 - along(2);
    this.lights[number * 4 + 3] = facing === 0 ? 0 : Math.trunc((1 << 18) / facing);
  }

  private coordinate(word: number) {
    const s = signed(word, 16);
    const t = word >> 16;
    this.rawS = this.s = s;
    this.rawT = this.t = t;
    if (this.material.texture >>> 30 === 1) {
      const m = this.texture;
      this.s = fixed(s * at0(m, 0) + t * at0(m, 4) + at0(m, 8) + at0(m, 12));
      this.t = fixed(s * at0(m, 1) + t * at0(m, 5) + at0(m, 9) + at0(m, 13));
    }
  }

  private normalCoordinate(x: number, y: number, z: number) {
    if (this.material.texture >>> 30 === 2) {
      const m = this.texture;
      this.s = signed(this.rawS + Math.floor((x * at0(m, 0) + y * at0(m, 4) + z * at0(m, 8)) / 0x200000), 16);
      this.t = signed(this.rawT + Math.floor((x * at0(m, 1) + y * at0(m, 5) + z * at0(m, 9)) / 0x200000), 16);
    }
  }

  private normal(x: number, y: number, z: number, m: Matrix) {
    const nx = direction(m, x, y, z, 0),
      ny = direction(m, x, y, z, 1),
      nz = direction(m, x, y, z, 2);
    const { diffuse, specular } = this.material;
    const emission = specular >>> 16;
    const sum = [fifth(emission, 0) << 14, fifth(emission, 1) << 14, fifth(emission, 2) << 14];
    for (let i = 0; i < 4; i++) {
      if (!((this.attributes >> i) & 1)) continue;
      const level =
        (((this.lights[i * 4 + 0] ?? 0) * nx) >> 9) +
        (((this.lights[i * 4 + 1] ?? 0) * ny) >> 9) +
        (((this.lights[i * 4 + 2] ?? 0) * nz) >> 9);
      let shine = 0;
      const lit = level > 0 ? signed(level, 11) : 0;
      if (level > 0) {
        const mirrored = signed(level + nz, 11);
        const squared = ((mirrored * mirrored) >> 10) & 0x3ff;
        shine = ((squared * (this.lights[i * 4 + 3] ?? 0)) >> 8) - 512;
        shine = shine < 0 ? 0 : Math.min(511, Math.max(0, signed(shine, 14)));
      }
      if (specular & 0x8000) shine = (((this.shine[shine >> 4] ?? 0) >> ((shine & 12) * 2)) & 255) << 1;
      for (let k = 0; k < 3; k++) {
        const glow = fifth(this.lights[16 + i] ?? 0, k);
        const spread = level > 0 ? (fifth(diffuse, k) * glow * lit) & 0xfffff : 0;
        sum[k] =
          (sum[k] ?? 0) + spread + (fifth(specular, k) * shine + (fifth(diffuse >>> 16, k) << 9)) * glow;
      }
    }
    this.red = Math.min(31, (sum[0] ?? 0) >>> 14);
    this.green = Math.min(31, (sum[1] ?? 0) >>> 14);
    this.blue = Math.min(31, (sum[2] ?? 0) >>> 14);
  }

  private vertex(x: number, y: number, z: number) {
    this.z = z;
    const m = this.clip;
    if (this.isClipOld) {
      project(m, this.matrices.current.position, this.projection);
      this.isClipOld = false;
    }
    const out = this.polygons;
    out.roomForVertex();
    const v = out.vertexCount++;
    const { positions, colours, coordinates } = out;
    for (let i = 0; i < 4; i++)
      positions[v * 4 + i] = fixed(
        x * at0(m, i) + y * at0(m, 4 + i) + z * at0(m, 8 + i) + 4096 * at0(m, 12 + i),
      );
    colours[v * 4] = this.red;
    colours[v * 4 + 1] = this.green;
    colours[v * 4 + 2] = this.blue;
    if (this.material.texture >>> 30 === 3) {
      const t = this.texture;
      coordinates[v * 2] =
        this.rawS + Math.floor((x * at0(t, 0) + y * at0(t, 4) + z * at0(t, 8)) / 0x1000000);
      coordinates[v * 2 + 1] =
        this.rawT + Math.floor((x * at0(t, 1) + y * at0(t, 5) + z * at0(t, 9)) / 0x1000000);
    } else {
      coordinates[v * 2] = this.s;
      coordinates[v * 2 + 1] = this.t;
    }
    this.primitive.add(v);
  }

  /** Keeps a polygon if the side it shows is one that is drawn. */
  private polygon(a: number, b: number, c: number, d: number) {
    const out = this.polygons;
    const p = out.positions;
    const get = (v: number, i: number) => p[v * 4 + i] ?? 0;
    const [ax, ay, aw] = [get(a, 0) - get(b, 0), get(a, 1) - get(b, 1), get(a, 3) - get(b, 3)];
    const [cx, cy, cw] = [get(c, 0) - get(b, 0), get(c, 1) - get(b, 1), get(c, 3) - get(b, 3)];
    const side =
      get(b, 0) * (ay * cw - aw * cy) + get(b, 1) * (aw * cx - ax * cw) + get(b, 3) * (ax * cy - ay * cx);
    if (side < 0 && !(this.attributes & 0x80)) return;
    if (side > 0 && !(this.attributes & 0x40)) return;
    if (!(this.attributes & POLYGON.SHOWS_BEYOND_FAR))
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
    out.attributes[i] = this.attributes;
    out.textures[i] = this.material.texture;
    out.palettes[i] = this.material.palette & 0x1fff;
    out.places[i] = out.viewports.length - 1;
  }
}

const IDENTITY = identity();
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
