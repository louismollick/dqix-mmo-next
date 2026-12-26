import { latin1, view } from "@dqix/rom/rom";
import type { ModelRecord } from "../model.ts";
import { get, key } from "./joints.ts";

export function dictionary<T>(d: DataView, at: number, decode: (p: number) => T) {
  const table = at + d.getUint16(at + 6, true);
  const size = d.getUint16(table, true);
  return Array.from({ length: d.getUint8(at + 1) }, (_, i) => decode(table + 4 + i * size));
}

export function name(d: DataView, p: number) {
  return latin1(new Uint8Array(d.buffer, d.byteOffset + p, 16));
}

export function textureSet(data: Uint8Array) {
  const d = view(data);
  function entries<T>(at: number, read: (q: number) => T) {
    const table = at + d.getUint16(at + 6, true);
    let p = table + d.getUint16(table + 2, true);
    return new Map(
      dictionary(d, at, (q) => {
        const id = name(d, p);
        p += 16;
        return [id, read(q)] as const;
      }),
    );
  }
  return {
    images: entries(d.getUint16(14, true), (q) => {
      const dimensions = d.getUint32(q + 4, true);
      return {
        params: d.getUint32(q, true),
        size: (dimensions & 2047) | (((dimensions >>> 11) & 2047) << 16),
      };
    }),
    palettes: entries(d.getUint32(52, true), (q) => d.getUint32(q, true)),
    imageBase: d.getUint16(8, true),
    compressedBase: d.getUint16(24, true),
    paletteBase: d.getUint16(44, true),
  };
}

// Fixed-point products round down before wrapping to a signed register.
// Large scale factors can exceed the exact integer range of a JS number.
function product(a: number, b: number) {
  const x = a * b;
  if (Math.abs(x) <= Number.MAX_SAFE_INTEGER) return Math.floor(x / 4096) | 0;
  return Number(BigInt.asIntN(32, (BigInt(a) * BigInt(b)) >> 12n));
}

function writeTextureMatrix(raw: Uint32Array, out: Int32Array) {
  const flags = raw[0] ?? 0;
  const size = raw[1] ?? 0;
  const w = size & 65535,
    h = size >>> 16;
  const u = (raw[2] ?? 0) | 0,
    v = (raw[3] ?? 0) | 0;
  const sx = (raw[4] ?? 0) | 0,
    sy = (raw[5] ?? 0) | 0;
  const rotation = raw[6] ?? 0;
  const sin = (rotation << 16) >> 16,
    cos = rotation >> 16;
  const x = (raw[7] ?? 0) | 0,
    y = (raw[8] ?? 0) | 0;

  out[15] = 4096;
  const a = product(sx, cos),
    b = product(sy, sin);
  const c = product(sx, sin),
    d = product(sy, cos);
  // Lower-left pivot. Round the rotated offset before applying scale.
  const dx = Math.floor((x * cos + y * sin) / 4096);
  const dy = flags & 2 ? -y | 0 : Math.floor((x * sin - y * cos) / 4096);
  const tx = Math.imul(w * 16, c - product(sx, dx));
  const ty = Math.imul(h * 16, 4096 - d - product(sy, dy));

  // Aspect correction uses a rounded ratio and a 32-bit product.
  out[0] = product(a, u);
  out[1] = product(Math.imul(b, Math.round((h * 4096) / w)) >> 12, u);
  out[4] = product(Math.imul(-c, Math.round((w * 4096) / h)) >> 12, v);
  out[5] = product(d, v);
  out[12] = product(tx, u);
  out[13] = product(ty, v);
}

type Defaults = Pick<ModelRecord["materials"], "diffuse" | "specular" | "polygon">;
export class Material {
  diffuse = 0;
  specular = 0;
  polygon = 0;
  texture = 0;
  palette = 0;
  transform = false;
  readonly uv = new Uint32Array(9);

  readonly #matrix = new Int32Array(16);

  /** Same 4x4 fixed-point texture transform as the draw list, without encoding it. */
  get textureMatrix() {
    if (!this.transform) return undefined;
    writeTextureMatrix(this.uv, this.#matrix.fill(0));
    return this.#matrix;
  }

  bind(base: ReturnType<typeof material>, defaults: Defaults) {
    this.diffuse = (base.diffuse & base.diffuseMask) | (defaults.diffuse & ~base.diffuseMask);
    this.specular = (base.specular & base.specularMask) | (defaults.specular & ~base.specularMask);
    this.polygon = (base.polygon & base.mask) | (defaults.polygon & ~base.mask);
    this.texture = base.texture;
    this.palette = base.palette;
    this.transform = base.transform;
    this.uv.set(base.uv);
  }
}

export function material(d: DataView, at: number) {
  const w = (p: number) => d.getUint32(at + p, true),
    h = (p: number) => d.getUint16(at + p, true);
  const flags = h(30),
    transform = !!(flags & 1);
  let p = 44;
  const read = () => {
    const v = w(p);
    p += 4;
    return v;
  };
  const uv = Uint32Array.of(
    0x38 | ((flags >> 1) & 7),
    w(32),
    w(36),
    w(40),
    transform && !(flags & 2) ? read() : 4096,
    transform && !(flags & 2) ? read() : 4096,
    transform && !(flags & 4) ? read() : 0x10000000,
    transform && !(flags & 8) ? read() : 0,
    transform && !(flags & 8) ? read() : 0,
  );
  return {
    diffuse: w(4),
    specular: w(8),
    polygon: w(12),
    mask: w(16),
    texture: w(20),
    palette: h(28),
    diffuseMask: (flags & 64 ? 65535 : 32768) | (flags & 128 ? 0xffff0000 : 0),
    specularMask: (flags & 512 ? 65535 : 32768) | (flags & 1024 ? 0xffff0000 : 0),
    transform,
    uv,
  };
}

type Apply = (m: Material, frame: number, set?: ReturnType<typeof textureSet>) => void;
type Curve = (frame: number) => number;

function interpolate(a: number, b: number, n: number, step: number) {
  return Math.floor((a * (step - n) + b * n) / step);
}

export function materialClip(data: Uint8Array) {
  const d = view(data),
    w = (p: number) => d.getUint32(p, true),
    h = (p: number) => d.getUint16(p, true);
  const pattern = w(0) === 0x5450004d,
    colour = w(0) === 0x4d41004d;
  if (!pattern && !colour && w(0) !== 0x5441004d) throw Error("Invalid material clip");
  function curve(p: number, index: number): Curve {
    const format = w(p),
      shift = format >>> 30,
      step = 1 << shift;
    const start = colour ? format & 65535 : w(p + 4);
    if (format & 0x20000000) return () => start;
    const last = colour ? (format >>> 16) & 8191 : format & 65535;
    function value(i: number) {
      if (colour) return index === 4 ? d.getUint8(start + i) : h(start + 2 * i);
      return format & 0x10000000 ? d.getInt16(start + 2 * i, true) : d.getInt32(start + 4 * i, true);
    }
    return (frame) => {
      const i = key(frame, shift, last),
        a = value(i),
        n = frame % step;
      if (!n || frame >= last) return a;
      const b = value(i + 1);
      if (colour && index < 4) {
        let rgb = 0;
        for (let bit = 0; bit <= 10; bit += 5)
          rgb |= interpolate((a >> bit) & 31, (b >> bit) & 31, n, step) << bit;
        return rgb;
      }
      if (!colour && index === 2)
        return (
          (interpolate((a << 16) >> 16, (b << 16) >> 16, n, step) & 65535) |
          (interpolate(a >> 16, b >> 16, n, step) << 16)
        );
      return interpolate(a, b, n, step);
    };
  }
  const tracks = dictionary(d, pattern ? 12 : 8, (p): Apply => {
    if (pattern) {
      const keys = Array.from({ length: h(p) }, (_, i) => {
        const k = h(p + 6) + 4 * i,
          tex = d.getUint8(k + 2),
          pal = d.getUint8(k + 3);
        return {
          frame: h(k),
          image: name(d, h(8) + tex * 16),
          palette: pal === 255 ? undefined : name(d, h(10) + pal * 16),
        };
      });
      return (m, frame, set) => {
        if (!set || !keys.length) return;
        let i = keys.length - 1;
        while (i && get(keys, i).frame > frame) i--;
        const k = get(keys, i);
        const image = set.images.get(k.image),
          palette = k.palette && set.palettes.get(k.palette);
        if (image !== undefined) {
          const base = ((image.params >>> 26) & 7) === 5 ? set.compressedBase : set.imageBase;
          m.texture = (m.texture & 0xc00f0000) | (image.params + base);
          m.uv[1] = image.size;
        }
        if (typeof palette === "number")
          m.palette = ((palette & 65535) + set.paletteBase) >>> (((m.texture >>> 26) & 7) === 2 ? 0 : 1);
      };
    }
    const size = colour ? 4 : 8;
    const a = curve(p, 0),
      b = curve(p + size, 1),
      c = curve(p + size * 2, 2),
      e = curve(p + size * 3, 3),
      f = curve(p + size * 4, 4);
    if (colour)
      return (m, t) => {
        m.diffuse = (m.diffuse & 0x8000) | a(t) | (b(t) << 16);
        m.specular = (m.specular & 0x8000) | c(t) | (e(t) << 16);
        m.polygon = (m.polygon & ~0x1f0000) | (f(t) << 16);
      };
    return (m, t) => {
      m.transform = true;
      const uv = m.uv;
      uv[4] = a(t);
      uv[5] = b(t);
      uv[6] = c(t);
      uv[7] = e(t);
      uv[8] = f(t);
      uv[0] =
        (get(uv, 0) & ~7) |
        (uv[4] === 4096 && uv[5] === 4096 ? 1 : 0) |
        (uv[6] === 0x10000000 ? 2 : 0) |
        (!uv[7] && !uv[8] ? 4 : 0);
      m.texture = (m.texture & 0x3fffffff) | 0x40000000;
    };
  });
  return { frames: h(4), tracks };
}
