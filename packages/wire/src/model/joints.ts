import { view } from "@dqix/rom/rom";

export function get<T>(a: ArrayLike<T>, i: number): T {
  const x = a[i];
  if (x === undefined) throw Error("Invalid model index");
  return x;
}

// The first 12 values are already in the order of MTX_MULT_4x3.
// Missing channels carry their identity values for use when blending.
const unit = [4096, 0, 0, 0, 4096, 0, 0, 0, 4096, 0, 0, 0, 4096, 4096, 4096, 4096, 4096, 4096];
export const TRANSLATION = 1,
  ROTATION = 2,
  SCALE = 4;
export function joint() {
  return { channels: 0, values: new Int32Array(unit) };
}
export type Joint = ReturnType<typeof joint>;

function pivot(m: Int32Array, bits: number, a: number, b: number) {
  const index = bits & 15;
  if (index >= 9) throw Error("Invalid pivot");
  let next = 0;
  for (let i = 0; i < 9; i++) {
    if (i === index) m[i] = bits & 16 ? -4096 : 4096;
    else if (i % 3 === index % 3 || Math.floor(i / 3) === Math.floor(index / 3)) m[i] = 0;
    else {
      const k = next++;
      m[i] = k === 0 ? a : k === 1 ? b : k === 2 ? (bits & 32 ? -b : b) : bits & 64 ? -a : a;
    }
  }
}

export function bindJoint(d: DataView, start: number) {
  const flags = d.getUint16(start, true),
    result = joint(),
    m = result.values;
  result.channels = ~flags & 7;
  let p = start + 4;
  if (!(flags & 1)) for (let i = 9; i < 12; i++, p += 4) m[i] = d.getInt32(p, true);
  if (flags & 8) {
    pivot(m, flags >> 4, d.getInt16(p, true), d.getInt16(p + 2, true));
    p += 4;
  } else if (!(flags & 2)) {
    m[0] = d.getInt16(start + 2, true);
    for (let i = 1; i < 9; i++, p += 2) m[i] = d.getInt16(p, true);
  }
  if (!(flags & 4)) for (let i = 12; i < 18; i++, p += 4) m[i] = d.getInt32(p, true);
  return result;
}

export function normalize(m: Int32Array, p: number) {
  const x = get(m, p),
    y = get(m, p + 1),
    z = get(m, p + 2);
  const sum = x * x + y * y + z * z;
  if (!sum) return;
  // The reciprocal is truncated before the square root is applied.
  const scale = (Math.floor(2 ** 56 / sum) * Math.floor(2 * Math.sqrt(sum))) / 2 ** 45;
  m[p] = Math.round(x * scale);
  m[p + 1] = Math.round(y * scale);
  m[p + 2] = Math.round(z * scale);
}

function cross(m: Int32Array, a: number, b: number, to: number, round = 0) {
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3,
      k = (i + 2) % 3;
    m[to + i] = Math.floor((get(m, a + j) * get(m, b + k) - get(m, a + k) * get(m, b + j) + round) / 4096);
  }
}

// Compressed tracks resume one key per frame after the last complete interval.
export function key(frame: number, shift: number, last: number) {
  return frame < last ? frame >> shift : (last >> shift) + frame - last;
}

type Sample = (out: Int32Array, time: number) => void;

/** Decode a JNT0 animation once. Sampling writes into the caller's workspace. */
export function jointClip(data: Uint8Array) {
  const d = view(data),
    u = (i: number) => d.getUint16(i, true),
    h = (i: number) => d.getInt16(i, true),
    w = (i: number) => d.getInt32(i, true);
  const frames = u(4),
    options = w(8),
    pivots = w(12),
    basis = w(16);
  if (w(0) !== 0x4341004a || !frames || u(6) > 256) throw Error("Invalid joint clip");

  function rotation(index: number, m: Int32Array) {
    if (index & 32768) {
      const p = pivots + (index & 32767) * 6;
      pivot(m, u(p), h(p + 2), h(p + 4));
    } else {
      // The sixth signed 13-bit component occupies the spare low bits of the first five.
      const p = basis + index * 10;
      let bits = h(p + 8) & 1;
      for (let i = 0; i < 5; i++) {
        const value = h(p + i * 2);
        m[i] = value >> 3;
        if (i < 4) bits = (bits << 3) | (value & 7);
      }
      m[5] = (bits << 19) >> 19;
      cross(m, 0, 3, 6);
    }
  }
  const tracks: ((out: Joint, time: number, base: Joint) => void)[] = [];
  for (let i = 0; i < u(6); i++) {
    let at = u(20 + 2 * i);
    const read = () => {
      const v = w(at);
      at += 4;
      return v;
    };
    const tag = read(),
      flags = tag & 1 ? 0x242 : tag;
    const constants = joint().values;
    const samples: Sample[] = [];
    let channels = 0,
      fromBase = 0;

    function curve(offset: number, constant: boolean) {
      const turn = offset === 0,
        scale = offset >= 12;
      if (constant) {
        if (turn) rotation(read() & 65535, constants);
        else {
          constants[offset] = read();
          if (scale) constants[offset + 3] = read();
        }
        return;
      }
      const format = read(),
        start = read(),
        shift = format >>> 30,
        last = (format >>> 16) & 8191;
      const narrow = !!(format & 0x20000000);
      const value = (j: number) => (narrow ? h(start + j * 2) : w(start + j * 4));
      const other = turn ? new Int32Array(9) : undefined;
      samples.push((out, time) => {
        const frame = time >> 12;
        const j = key(frame, shift, last);
        const step = frame < last ? 1 << shift : 1;
        const next = frame + step - (frame % step) >= frames ? (options & 2 ? 0 : j) : j + 1;
        const fraction = next === j ? 0 : ((frame % step) * 4096 + (time & 4095)) / step;
        if (other) {
          const a = u(start + j * 2);
          rotation(a, out);
          if (!fraction) {
            if (a & 32768) normalize(out, 6);
            return;
          }
          const b = u(start + next * 2);
          rotation(b, other);
          // A midpoint uses the sum of two keys. Doubling both weights
          // changes the rounding of the integer square root below.
          const span = fraction === 2048 && !(time & 4095) ? 2 : step;
          for (let k = 0; k < 9; k++) {
            const v = get(out, k);
            out[k] = v * span + Math.floor(((get(other, k) - v) * fraction * span) / 4096);
          }
          normalize(out, 0);
          normalize(out, 3);
          if (a & b & 32768) normalize(out, 6);
          else cross(out, 0, 3, 6);
        } else {
          const stride = scale ? 2 : 1;
          for (let k = 0; k < stride; k++) {
            const v = value(j * stride + k);
            const dest = offset + k * 3;
            out[dest] = v;
            if (!fraction) continue;
            const right = value(next * stride + k);
            // Compressed whole-frame scales use a wide weighted sum.
            // Subframe deltas wrap at 32 bits for both translation and scale.
            if (scale && !(time & 4095)) out[dest] = v + Math.floor(((right - v) * fraction) / 4096);
            else if (!narrow && fraction === 2048 && !(time & 4095)) out[dest] = (v >> 1) + (right >> 1);
            else out[dest] = v + Math.floor((Math.imul(right - v, fraction * step) >> 12) / step);
          }
        }
      });
    }
    if (flags & 4) fromBase |= TRANSLATION;
    else if (!(flags & 2)) {
      channels |= TRANSLATION;
      for (let j = 0; j < 3; j++) curve(9 + j, !!(flags & (8 << j)));
    }
    if (flags & 128) fromBase |= ROTATION;
    else if (!(flags & 64)) {
      channels |= ROTATION;
      curve(0, !!(flags & 256));
    }
    if (flags & 1024) fromBase |= SCALE;
    else if (!(flags & 512)) {
      channels |= SCALE;
      for (let j = 0; j < 3; j++) curve(12 + j, !!(flags & (2048 << j)));
    }
    tracks[tag >>> 24] = (out, time, base) => {
      out.channels = channels | (base.channels & fromBase);
      out.values.set(constants);
      if (fromBase)
        for (let k = 0; k < 18; k++) {
          if (fromBase & (k < 9 ? ROTATION : k < 12 ? TRANSLATION : SCALE))
            out.values[k] = get(base.values, k);
        }
      for (const sample of samples) sample(out.values, time);
    };
  }
  return {
    frames,
    tracks,
    time: (t: number) => {
      const bounded = Math.min(frames * 4096 - 1, Math.max(0, t));
      return options & 1 ? bounded : bounded & ~4095;
    },
  };
}

export type JointLayer = {
  tracks?: Uint16Array;
  clip: ReturnType<typeof jointClip>;
  time: number;
  weight: number;
};
function mapped(layer: JointLayer, i: number) {
  const id = layer.tracks?.[i] ?? 256 + i;
  return (id & 0x300) === 0x100 ? layer.clip.tracks[id & 255] : undefined;
}
export class Pose {
  readonly #parent = new Int32Array(6);
  last = joint();
  inherited: Int32Array | undefined;
  readonly #sample = joint();
  readonly #mixed = joint();
  evaluate(i: number, base: Joint, layers: readonly JointLayer[], parent?: Int32Array, root?: Int32Array) {
    this.inherited = parent;
    this.last = base;
    if (!layers.length) return base;
    if (layers.length === 1) {
      const layer = get(layers, 0),
        track = mapped(layer, i);
      if (!track || !layer.weight) return base;
      track(this.#sample, layer.clip.time(layer.time), base);
      this.last = this.#sample;
      return this.#sample;
    }
    let sum = 0;
    for (const l of layers) if (mapped(l, i)) sum += l.weight;
    if (!sum) return base;
    const out = this.#mixed,
      m = out.values;
    out.channels = 0;
    m.fill(0);
    if (parent || root) this.#parent.fill(0);
    if (parent) this.inherited = this.#parent;
    root?.fill(4096);
    let scaled = false;
    for (const l of layers) {
      const track = mapped(l, i);
      if (!track || !l.weight) continue;
      track(this.#sample, l.clip.time(l.time), base);
      this.last = this.#sample;
      out.channels |= this.#sample.channels;
      const weight = Math.floor((l.weight * 4096) / sum);
      // A self-parented root writes back to its own scale slot. Each
      // contributing layer therefore sees the product through that layer.
      if (root) {
        const inherited = scaled;
        if (this.#sample.channels & SCALE) {
          scaled = true;
          for (let k = 0; k < 6; k++)
            root[k] = Math.floor((get(root, k) * get(this.#sample.values, 12 + k)) / 4096);
        }
        if (inherited) this.inherited = this.#parent;
        else for (let k = 0; k < 6; k++) this.#parent[k] = get(this.#parent, k) + weight;
        parent = inherited ? root : undefined;
      }
      if (parent)
        for (let k = 0; k < 6; k++)
          this.#parent[k] = get(this.#parent, k) + (Math.imul(get(parent, k), weight) >> 12);
      for (let k = 0; k < 18; k++)
        m[k] = get(m, k) + Math.floor((get(this.#sample.values, k) * weight) / 4096);
    }
    if (out.channels & ROTATION) {
      cross(m, 0, 3, 6, 2048);
      normalize(m, 0);
      normalize(m, 6);
      cross(m, 6, 0, 3, 2048);
    }
    return out;
  }
}
