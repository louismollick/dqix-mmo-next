// Packed ROM mesh instructions, independent of the scene entries.
const COMMAND_WORDS: Record<number, number> = {
  20: 1,
  27: 3,
  32: 1,
  33: 1,
  34: 1,
  35: 2,
  36: 1,
  37: 1,
  38: 1,
  39: 1,
  40: 1,
  64: 1,
};

export const NO_CORNER = 0xffffffff;
export const signed = (value: number, bits: number) => (value << (32 - bits)) >> (32 - bits);
export const tenth = (word: number, i: number) => signed(word >> (i * 10), 10);

/** Triangle and quad strips keep the last pair, in submission order. */
class Primitive {
  private shape = 0;
  private readonly waiting = new Uint32Array(4);
  private count = 0;
  private odd = false;

  constructor(private readonly emit: (a: number, b: number, c: number, d: number) => void) {}

  begin(shape: number) {
    this.shape = shape;
    this.count = 0;
    this.odd = false;
  }

  add(v: number) {
    const { waiting, shape } = this;
    waiting[this.count++] = v;
    if (this.count < (shape & 1 ? 4 : 3)) return;
    const [a = 0, b = 0, c = 0, d = 0] = waiting;
    if (shape === 0) this.emit(a, b, c, NO_CORNER);
    else if (shape === 1) this.emit(a, b, c, d);
    else if (shape === 2) {
      if (this.odd) this.emit(b, a, c, NO_CORNER);
      else this.emit(a, b, c, NO_CORNER);
      this.odd = !this.odd;
      waiting[0] = b;
      waiting[1] = c;
    } else {
      this.emit(a, b, d, c);
      waiting[0] = c;
      waiting[1] = d;
    }
    this.count = shape < 2 ? 0 : 2;
  }
}

type Joint = {
  /** -1 uses the matrix at entry. Scaling changes position only. */
  slot: number;
  scale?: [number, number, number];
  low: number[];
  high: number[];
  points: Vertex[];
};

type Normal = { word: number; joint: number };
type Vertex = {
  x: number;
  y: number;
  z: number;
  joint: number;
  colour: number | undefined;
  normal: Normal | undefined;
  uv: number | undefined;
  /** A NORMAL after TEXCOORD supplies coordinates in mode 2, even after COLOR. */
  mapping: number | undefined;
};

const cache = new WeakMap<Uint8Array, Mesh>();
export type Mesh = ReturnType<typeof parse>;

/** A model binding owns immutable mesh bytes. Rebinding a handle creates a new mesh. */
export function meshOf(bytes: Uint8Array) {
  let mesh = cache.get(bytes);
  if (!mesh) {
    mesh = parse(bytes);
    cache.set(bytes, mesh);
  }
  return mesh;
}

function parse(bytes: Uint8Array) {
  // Four opcodes to a word, followed by their arguments in the same order.
  const words =
    bytes.byteOffset % 4 === 0
      ? new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length >> 2)
      : new Uint32Array(bytes.slice().buffer, 0, bytes.length >> 2);
  const vertices: Vertex[] = [];
  const corners: number[] = [];
  const primitive = new Primitive((a, b, c, d) => corners.push(a, b, c, d));
  const joints: Joint[] = [];
  let slot = -1,
    scale: Joint["scale"],
    joint = -1;
  function matrix() {
    if (joint !== -1) return joint;
    joint = joints.findIndex(
      (j) =>
        j.slot === slot &&
        j.scale?.[0] === scale?.[0] &&
        j.scale?.[1] === scale?.[1] &&
        j.scale?.[2] === scale?.[2],
    );
    if (joint === -1) {
      joint = joints.length;
      if (joint >= 33) throw Error("Mesh exceeds the matrix palette");
      joints.push({
        slot,
        ...(scale && { scale }),
        points: [],
        low: [Infinity, Infinity, Infinity],
        high: [-Infinity, -Infinity, -Infinity],
      });
    }
    return joint;
  }

  const seen = new Set<string>();
  let x = 0,
    y = 0,
    z = 0;
  let colour: number | undefined,
    uv: number | undefined,
    normal: Normal | undefined,
    mapping: number | undefined;
  for (let i = 0; i < words.length; ) {
    const packed = words[i++] ?? 0;
    for (let shift = 0; shift < 32; shift += 8) {
      const op = (packed >>> shift) & 255;
      const word = words[i] ?? 0,
        n = COMMAND_WORDS[op] ?? 0;
      if (i + n > words.length) throw Error("Incomplete mesh command");
      const other = words[i + 1] ?? 0,
        last = words[i + 2] ?? 0;
      i += n;
      switch (op) {
        case 0:
        case 0x41:
          continue;
        case 0x14:
          slot = word & 31;
          scale = undefined;
          joint = -1;
          continue;
        case 0x1b:
          scale = [word | 0, other | 0, last | 0];
          joint = -1;
          continue;
        case 0x40:
          primitive.begin(word & 3);
          continue;
        case 0x20:
          colour = word & 0x7fff;
          normal = undefined;
          continue;
        case 0x21:
          mapping = word;
          normal = { word, joint: matrix() };
          colour = undefined;
          continue;
        case 0x22:
          uv = word;
          mapping = undefined;
          continue;
        case 0x23:
          x = signed(word, 16);
          y = word >> 16;
          z = signed(other, 16);
          break;
        case 0x24:
          x = tenth(word, 0) * 64;
          y = tenth(word, 1) * 64;
          z = tenth(word, 2) * 64;
          break;
        case 0x25:
          x = signed(word, 16);
          y = word >> 16;
          break;
        case 0x26:
          x = signed(word, 16);
          z = word >> 16;
          break;
        case 0x27:
          y = signed(word, 16);
          z = word >> 16;
          break;
        case 0x28:
          x = signed(x + tenth(word, 0), 16);
          y = signed(y + tenth(word, 1), 16);
          z = signed(z + tenth(word, 2), 16);
          break;
        default:
          throw Error("Unexpected mesh command");
      }
      const index = matrix();
      const bounds = joints[index];
      if (!bounds) throw Error("Missing mesh joint");
      primitive.add(vertices.length);
      const v = { x, y, z, joint: index, colour, normal, uv, mapping };
      vertices.push(v);
      // Seams and strips repeat the same point with different normals or UVs.
      const key = `${index},${x},${y},${z}`;
      if (!seen.has(key)) {
        seen.add(key);
        bounds.points.push(v);
        for (const [axis, value] of [x, y, z].entries()) {
          bounds.low[axis] = Math.min(bounds.low[axis] ?? Infinity, value);
          bounds.high[axis] = Math.max(bounds.high[axis] ?? -Infinity, value);
        }
      }
    }
  }
  return { bytes, vertices, corners, joints, slot, scale };
}

/** One indexed palette entry: four columns of clip, then three of direction. */
export const JOINT_WORDS = 28;
/** Immutable for the picture. The model player can submit this directly with Polygons.addMesh. */
export type MeshDraw = {
  mesh: Mesh;
  matrices: Int32Array;
  texture: Int32Array;
  /** Diffuse, ambient, specular (bit 15 enables shininess), emission. */
  material: Int32Array;
  /** Four (x, y, z, half) vectors, then four RGB555 colours. */
  lights: Int32Array;
  shine: Int32Array;
  attributes: number;
  image: number;
  palette: number;
  viewport: [number, number, number, number];
};

function transform(m: Int32Array, k: number, x: number, y: number, z: number) {
  return Math.floor((x * (m[k] ?? 0) + y * (m[k + 4] ?? 0) + z * (m[k + 8] ?? 0)) / 4096) + (m[k + 12] ?? 0);
}

/** Screen coverage for layout. Project a box per joint. A portrait needs
 * pixel-accurate extrema, so refine only boxes that can extend the crop. */
export function meshBounds(draws: readonly (MeshDraw | undefined)[], exact = false) {
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const draw of draws) {
    if (!draw) continue;
    const { mesh, matrices: m } = draw;
    const [ox, oy, width, height] = draw.viewport;
    let offset = 0;
    for (const { low, high, points } of mesh.joints) {
      const at = offset;
      offset += JOINT_WORDS;
      if (!points.length) continue;

      let minX = Infinity,
        maxX = -Infinity,
        minY = Infinity,
        maxY = -Infinity;
      const include = (x: number, y: number, z: number) => {
        const w = transform(m, at + 3, x, y, z);
        if (w <= 0) return false;
        const u = ox + (width / 2) * (1 + transform(m, at, x, y, z) / w);
        const v = oy + (height / 2) * (1 - transform(m, at + 1, x, y, z) / w);
        minX = Math.min(minX, u);
        maxX = Math.max(maxX, u);
        minY = Math.min(minY, v);
        maxY = Math.max(maxY, v);
        return true;
      };
      if (!exact || points.length > 8) {
        let behind = false;
        for (let i = 0; i < 8; i++) {
          if (
            !include((i & 1 ? low : high)[0] ?? 0, (i & 2 ? low : high)[1] ?? 0, (i & 4 ? low : high)[2] ?? 0)
          )
            behind = true;
        }
        if (exact && !behind && minX > left + 1 && maxX < right - 1 && minY > top + 1 && maxY < bottom - 1)
          continue;
      }
      if (exact) {
        minX = minY = Infinity;
        maxX = maxY = -Infinity;
        for (const v of points) if (!include(v.x, v.y, v.z)) return;
      }
      left = Math.min(left, minX);
      right = Math.max(right, maxX);
      top = Math.min(top, minY);
      bottom = Math.max(bottom, maxY);
    }
  }
  return { left, right, top, bottom };
}
