import { type Rom, view } from "@dqix/rom/rom";
import { unfold } from "@dqix/rom/unfold";
import { MODEL_CONFIG } from "./commands.ts";
import { get, joint, jointClip, Pose, ROTATION, SCALE, TRANSLATION } from "./model/joints.ts";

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
const identity = [4096, 0, 0, 0, 4096, 0, 0, 0, 4096];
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
  readonly #clips = new Map<string, ReturnType<typeof jointClip>>();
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
    return this.#read(id, clipArchive, jointClip, this.#clips);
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
    const layer = (id: string, time: number, weight: number) => {
      const clip = this.#clip(id);
      check(
        clip.tracks.length === 14 && Number.isInteger(time) && time >= 0 && time < clip.frames * 4096,
        "clip",
      );
      return { clip, time, weight };
    };
    const layers = [layer(clipId, t, 4096 - weight)];
    if (second) layers.push(layer(second, u, weight));
    const pose = new Pose(),
      base = joint();
    const parts: number[][] = [];
    for (let i = 0; i < 14; i++) {
      const { channels, values } = pose.evaluate(i, base, layers);
      const r = channels & ROTATION,
        p = channels & TRANSLATION;
      check(!(channels & SCALE) && (i < 2 ? !r && !p : i === 3 ? !p : !!p), "bone layout");
      if (r || p) parts.push(Array.from(values.subarray(r ? 0 : 9, p ? 12 : 9)));
    }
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
