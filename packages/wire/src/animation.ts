import { type Rom, view } from "@dqix/rom/rom";
import { unfold } from "@dqix/rom/unfold";
import { MODEL_CONFIG } from "./commands.ts";

/** One or two authoritative animation clocks, in 1/4096 frames. */
export type PoseState = readonly [
  body: string,
  clip: string,
  time: number,
  second: string | 0,
  otherTime: number,
  weight: number,
];

function check(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error(`Unsupported field animation: ${what}`);
}
function get<T>(a: ArrayLike<T>, i: number): T {
  const value = a[i];
  if (value === undefined) throw new Error("Missing field animation value");
  return value;
}
const identity = [4096, 0, 0, 0, 4096, 0, 0, 0, 4096];
const zero = [0, 0, 0];
function normalize(a: number[]) {
  const sum = a.reduce((s, x) => s + x * x, 0);
  check(sum > 0, "zero axis");
  // The half-unit step matters even when every input is an integer.
  const scale = (2048 * Math.floor(2 * Math.sqrt(sum))) / sum;
  return a.map((x) => Math.round(x * scale));
}
function cross(a: number[], b: number[], round = false) {
  return [0, 1, 2].map((i) => {
    const j = (i + 1) % 3,
      k = (i + 2) % 3;
    return Math.floor((get(a, j) * get(b, k) - get(a, k) * get(b, j)) / 4096 + (round ? 0.5 : 0));
  });
}
function blend(a: number[], b: number[], weight: number) {
  return a.map((v, i) => Math.floor((v * (4096 - weight)) / 4096) + Math.floor((get(b, i) * weight) / 4096));
}
function mixRotation(a: number[] | undefined, b: number[] | undefined, weight: number) {
  if (!a && !b) return;
  const v = blend(a ?? identity, b ?? identity, weight);
  const x = normalize(v.slice(0, 3));
  const z = normalize(cross(v.slice(0, 3), v.slice(3, 6), true));
  return [...x, ...cross(z, x, true), ...z];
}

/** The uniform, unscaled 14-joint clips used by the field Hero. */
function clip(data: Uint8Array) {
  const d = view(data),
    u = (i: number) => d.getUint16(i, true),
    h = (i: number) => d.getInt16(i, true),
    w = (i: number) => d.getInt32(i, true);
  const count = u(4),
    piv = w(12),
    full = w(16);
  check(
    w(0) === 0x4341004a &&
      u(6) === 14 &&
      w(8) === 3 &&
      count > 0 &&
      count <= 256 &&
      piv >= 48 &&
      piv <= full &&
      full <= data.length,
    "clip",
  );
  function rotation(index: number) {
    if (index & 32768) {
      const off = piv + (index & 32767) * 6;
      const flag = u(off),
        a = h(off + 2),
        b = h(off + 4);
      check(off + 6 <= full, "pivot index");
      if (flag === 36) return [a, 0, b, 0, 4096, 0, -b, 0, a];
      check(flag === 0 || flag === 32, "pivot");
      return [4096, 0, 0, 0, a, b, 0, flag === 32 ? -b : b, a];
    }
    // Five signed 13-bit components. The remaining low bits hold the sixth.
    const at = full + index * 10;
    const a = h(at),
      b = h(at + 2),
      c = h(at + 4),
      e = h(at + 6),
      f = h(at + 8);
    const last = ((f & 1) << 12) | ((a & 7) << 9) | ((b & 7) << 6) | ((c & 7) << 3) | (e & 7);
    const x = [a >> 3, b >> 3, c >> 3],
      y = [e >> 3, f >> 3, (last << 19) >> 19];
    return [...x, ...y, ...cross(x, y)];
  }
  function axis(flag: number, read: () => number) {
    if (flag) {
      const value = read();
      return () => value;
    }
    const format = read(),
      start = read();
    check(format === count * 65536 || format === count * 65536 + 0x20000000, "translation spacing");
    const sample = (j: number) => (format & 0x20000000 ? h(start + j * 2) : w(start + j * 4));
    return (t: number) => {
      const i = t >> 12,
        left = sample(i);
      return left + Math.floor(((sample((i + 1) % count) - left) * (t & 4095)) / 4096);
    };
  }
  function turns(flag: number, read: () => number) {
    if (flag & 64) return;
    if (flag & 256) {
      const r = rotation(read());
      return () => r;
    }
    check(read() === count * 65536, "rotation spacing");
    const start = read();
    const keys = Array.from({ length: count }, (_, i) => rotation(u(start + 2 * i)));
    return (t: number) => {
      const i = t >> 12,
        j = (i + 1) % count,
        f = t & 4095,
        a = get(keys, i);
      // Exact keys keep both stored rows. Only a sampled pivot needs
      // its third row normalized. Constant pivots stay untouched.
      if (!f) return u(start + 2 * i) & 0x8000 ? [...a.slice(0, 6), ...normalize(a.slice(6))] : a;
      const b = get(keys, j);
      const v = a.map((x, k) => x + Math.floor(((get(b, k) - x) * f) / 4096));
      const x = normalize(v.slice(0, 3)),
        y = normalize(v.slice(3, 6));
      const pivots = u(start + 2 * i) & u(start + 2 * j) & 0x8000;
      return [...x, ...y, ...(pivots ? normalize(v.slice(6, 9)) : cross(x, y))];
    };
  }
  const tracks = Array.from({ length: 14 }, (_, i) => {
    let at = u(20 + i * 2);
    check(at >= 48 && at + 4 <= piv, "track offset");
    const read = () => {
      const v = w(at);
      at += 4;
      return v;
    };
    const tag = read(),
      flag = tag & 0xffffff;
    check(
      tag >>> 24 === i && [0x3b7b, 0x3b28, 0x3a00, 0x3a3a, 0x3b38, 0x3a38, 0x3b78].includes(flag),
      "track",
    );
    const position = flag & 2 ? undefined : [8, 16, 32].map((bit) => axis(flag & bit, read));
    const turn = turns(flag, read);
    check(at <= piv, "track bounds");
    return (t: number) => ({ r: turn?.(t), p: position?.map((f) => f(t)) });
  });
  return (t: number) => {
    check(Number.isInteger(t) && t >= 0 && t < count * 4096, "time");
    return tracks.map((f) => f(t));
  };
}

/** Only hierarchy and envelope commands matter for the animated matrices. */
function skeleton(data: Uint8Array) {
  const d = view(data),
    start = d.getUint32(4, true),
    end = d.getUint32(8, true),
    env = d.getUint32(16, true);
  check(
    d.getUint32(0, true) === data.length &&
      data[23] === 14 &&
      start >= 64 &&
      start < end &&
      end <= data.length,
    "model",
  );
  const parents: number[] = [];
  const blends: { bone: number; position: number[]; normal: number[] | undefined }[][] = [];
  for (let i = start; i < end; ) {
    const cmd = d.getUint8(i++),
      kind = cmd & 31;
    if (kind === 1) {
      check(parents.length === 14, "bones");
      return { parents, blends };
    }
    if (kind === 6) {
      const parent = d.getUint8(i + 1);
      check(data[i] === parents.length && parent < Math.max(1, parents.length), "hierarchy");
      parents.push(parent);
      i += 3 + ((cmd >> 5) & 1) + ((cmd >> 6) & 1);
    } else if (kind === 9) {
      check(data[i + 1] === 2 && blends.length < 2 && env >= end && env + 14 * 84 <= data.length, "skin");
      blends.push(
        [0, 1].map((j) => {
          const bone = d.getUint8(i + 3 + 3 * j),
            weight = d.getUint8(i + 4 + 3 * j);
          check([2, 10, 12].includes(bone) && weight === 128, "weights");
          const src = Array.from({ length: 21 }, (_, k) => d.getInt32(env + 84 * bone + k * 4, true));
          // These envelopes usually only translate the joint origin.
          const translationOnly = identity.every((v, k) => src[k] === v && src[k + 12] === v);
          return {
            bone,
            position: src.slice(0, 12),
            normal: translationOnly ? undefined : [...src.slice(12), 0, 0, 0],
          };
        }),
      );
      i += 8;
    } else if (kind === 2) i += 2;
    else if ([3, 4, 5].includes(kind)) i++;
    else check(kind === 0 || kind === 11, "model command");
  }
  throw new Error("Unterminated field skeleton");
}

// A translation-only envelope leaves the first three rows intact. Pass those
// rows in out to compute just the remaining translation with the same rounding.
function multiply(a: ArrayLike<number>, b: ArrayLike<number>, out: number[] = []) {
  for (let i = out.length; i < 12; i += 3) {
    const x = get(a, i),
      y = get(a, i + 1),
      z = get(a, i + 2);
    for (let k = 0; k < 3; k++) {
      const dot = x * get(b, k) + y * get(b, k + 3) + z * get(b, k + 6);
      out.push(Math.floor(dot / 4096) + (i === 9 ? get(b, 9 + k) : 0));
    }
  }
  return out;
}

const modelArchive = "data/pack_lv5/chara_pc.gp2";
const clipArchive = "data/pack_lv5/chara_mp.gp2";

export class PlayerModel {
  readonly #files = new Map<number, ReturnType<typeof unfold>>();
  readonly #clips = new Map<string, ReturnType<typeof clip>>();
  readonly #models = new Map<string, ReturnType<typeof skeleton>>();
  constructor(private readonly rom: Rom) {}

  #read<T>(id: string, archive: string, decode: (data: Uint8Array) => T, cache: Map<string, T>): T {
    const prior = cache.get(id);
    if (prior) return prior;
    check(/^\d{1,5}\.\d{1,5}\.\d{1,7}\.\d{1,5}$/.test(id), "asset ID");
    const numbers = id.split(".").map(Number);
    const file = get(numbers, 0),
      member = get(numbers, 1),
      start = get(numbers, 2),
      size = get(numbers, 3);
    check(file === this.rom.paths.get(archive) && size > 0 && size <= 65536, "archive");
    let members = this.#files.get(file);
    if (!members) {
      members = unfold(this.rom.file(file));
      this.#files.set(file, members);
    }
    const part = get(members, member)().find(
      (p) => p.byteOffset <= start && p.byteOffset + p.length >= start + size,
    );
    check(part, "member");
    const d = view(part),
      section = d.getUint32(16, true);
    check(
      d.getUint32(0, true) === (archive === clipArchive ? 0x30414342 : 0x30444d42) &&
        start === part.byteOffset + section + 48 &&
        d.getUint32(section + 4, true) === size + 48,
      "resource",
    );
    const value = decode(new Uint8Array(part.buffer, start, size));
    if (cache.size >= 64) cache.clear();
    cache.set(id, value);
    return value;
  }
  #model(id: string) {
    return this.#read(id, modelArchive, skeleton, this.#models);
  }
  #clip(id: string) {
    return this.#read(id, clipArchive, clip, this.#clips);
  }

  checkGarment(id: string, cloth: string) {
    const body = this.#model(id),
      gear = this.#model(cloth);
    check(
      body.parents.every((p, i) => p === gear.parents[i]),
      "garment",
    );
  }

  pose([id, clipId, t, second, u, weight]: PoseState, cloth: string) {
    this.checkGarment(id, cloth);
    check(Number.isInteger(weight) && weight >= 0 && weight < 4096 && (second || (!weight && !u)), "weight");
    const first = this.#clip(clipId)(t),
      other = second ? this.#clip(second)(u) : undefined;
    const parts: number[][] = [];
    first.forEach((a, i) => {
      const b = other && get(other, i);
      const r = b ? mixRotation(a.r, weight ? b.r : undefined, weight) : a.r;
      const p = b && (a.p || (weight && b.p)) ? blend(a.p ?? zero, b.p ?? zero, weight) : a.p;
      check(i < 2 ? !r && !p : i === 3 ? !p : !!p, "bone layout");
      if (r || p) parts.push([...(r ?? []), ...(p ?? [])]);
    });
    return parts;
  }

  /** Reconstruct positions and normals separately. Scale only affects position. */
  skin(words: Uint32Array, parts: number[][], id: string, cloth: string) {
    const body = this.#model(id),
      gear = this.#model(cloth);
    check(parts.length === 11 || parts.length === 12, "joint layout");
    const transforms = [...body.blends, ...gear.blends];
    check(
      words[0] === MODEL_CONFIG &&
        words[17] === 0xc17 &&
        words[43] === 0xc19 &&
        words[56] === 0x31b &&
        words.length >= 62,
      "root",
    );
    const signed = new Int32Array(words.buffer, words.byteOffset, words.length);
    const orientation = multiply(signed.subarray(44, 56), signed.subarray(18, 30));
    const root = multiply(
      [get(signed, 57), 0, 0, 0, get(signed, 58), 0, 0, 0, get(signed, 59), 0, 0, 0],
      orientation,
    );
    type MatrixPair = { normal: number[]; position: number[] };
    const layers: MatrixPair[] = [];
    const node = (i: number): MatrixPair => {
      if (i < 2) return { normal: orientation, position: root };
      const known = layers[i];
      if (known) return known;
      const parent = node(get(body.parents, i));
      // Identity transforms disappear from the command list. Only node 3
      // changes between the two layouts understood here.
      const transform = get(parts, i - 2 - (parts.length === 11 && i >= 4 ? 1 : 0));
      check(i !== 3 && transform.length === 12, "skin bone");
      const result = {
        normal: multiply(transform, parent.normal),
        position: multiply(transform, parent.position),
      };
      layers[i] = result;
      return result;
    };
    const matrices: number[][] = [];
    for (const weights of transforms) {
      const normal = Array<number>(12).fill(0),
        position = Array<number>(12).fill(0);
      for (const p of weights) {
        const bone = node(p.bone);
        const n = p.normal ? multiply(p.normal, bone.normal) : bone.normal,
          m = multiply(p.position, bone.position, p.normal ? [] : bone.position.slice(0, 9));
        for (let k = 0; k < 12; k++) {
          if (k < 9) normal[k] = get(normal, k) + Math.floor(get(n, k) / 2);
          position[k] = get(position, k) + Math.floor(get(m, k) / 2);
        }
      }
      matrices.push(normal, position);
    }
    return matrices;
  }
}
