import type { Rom } from "@dqix/rom/rom";
import { PlayerModel } from "./animation.ts";

// Represent a source pose as normal drawing commands with references to
// verified joints. Compare these against the previous compact drawing just
// like any other commands. Meshes, materials and camera are still explicit.
const POSE = 0x13a0;
const JOINT = 0x80;
const SKIN = 0x90;
export const posed = (words: Uint32Array) => words[0] === POSE;
export type Motion = {
  body: string;
  cloth: string;
  clip: string;
  second: string;
  t: number;
  u: number;
  weight: number;
};
type Sample = Motion & { parts: number[][]; full: Uint32Array; pose: Uint32Array; offsets: Uint32Array };
const readers = new WeakMap<Rom, { actor: PlayerModel; recent: Sample[] }>();
function reader(rom: Rom) {
  let entry = readers.get(rom);
  if (!entry) {
    entry = { actor: new PlayerModel(rom), recent: [] };
    readers.set(rom, entry);
  }
  return entry;
}

function joint(index: number, count: number) {
  return JOINT + index + (count === 11 && index > 0 ? 3 : 2);
}

function jointHeader(size: number) {
  return size === 12 ? 0xc19 : size === 9 ? 0x91a : 0x31c;
}

function asset(id: string) {
  return id ? id.split(".").map(Number) : [0, 0, 0, 0];
}

function matches(a: Uint32Array, b: Uint32Array, from = 0) {
  if (a.length !== b.length) return false;
  for (let i = from; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function pack(
  rom: Rom,
  full: Uint32Array,
  { body, cloth, clip, second, t, u, weight, transforms }: Motion & { transforms: Uint32Array },
) {
  const { actor, recent } = reader(rom);
  // Joint samples depend only on the clips and clocks. Reusing an entire
  // drawing also requires the same models, offsets and submitted matrices.
  let parts: number[][] | undefined;
  let known: Sample | undefined;
  for (const s of recent) {
    if (s.t !== t || s.u !== u || s.weight !== weight || s.clip !== clip || s.second !== second) continue;
    parts = s.parts;
    if (s.body === body && s.cloth === cloth) {
      known = s;
      break;
    }
  }
  // The first command is the camera projection. Copy its 16 arguments
  // verbatim after the pose header. View and model transforms must match.
  if (
    known &&
    known.full[0] === full[0] &&
    matches(transforms, known.offsets) &&
    matches(full, known.full, 17)
  ) {
    const pose = known.pose.slice();
    pose.set(full.subarray(1, 17), 21);
    return pose;
  }
  if (!parts) parts = actor.pose([body, clip, t, second || 0, u, weight], cloth);
  else if (!known) actor.checkGarment(body, cloth);
  const skin = actor.skin(full, parts, body, cloth);
  if (transforms.length !== 2 * parts.length + skin.length) throw Error("Unexpected transform count");
  const result = new Uint32Array(20 + full.length);
  result.set([POSE, ...asset(body), ...asset(cloth), ...asset(clip), ...asset(second), t, u, weight]);
  // The host names every submitted matrix, in order. Never infer joint
  // locations from a matching position or camera in the drawing.
  let start = 0,
    n = 20,
    nextSkin = 0,
    nextJoint = 0;
  for (const at of transforms) {
    const header = full[at - 1];
    const blend = header === 0xc17;
    const index = nextJoint % parts.length;
    const values = blend ? skin[nextSkin++] : parts[index];
    if (!values || at <= start || (!blend && header !== jointHeader(values.length)))
      throw Error("Invalid pose location");
    if (!blend) nextJoint++;
    for (let i = 0; i < values.length; i++) {
      const value = values[i];
      if (value === undefined || full[at + i] !== value >>> 0) throw Error("Pose mismatch");
    }
    while (start < at - 1) result[n++] = full[start++] ?? 0;
    result[n++] = blend ? SKIN : joint(index, parts.length);
    start = at + values.length;
  }
  if (nextSkin !== skin.length) throw Error("Missing skin matrix");
  while (start < full.length) result[n++] = full[start++] ?? 0;
  const pose = result.subarray(0, n);
  // Keep private copies, bounded to about 256 KiB of command words per ROM.
  if (!known && full.length <= 2048 && (transforms[0] ?? 0) >= 62) {
    if (recent.length === 16) recent.shift();
    recent.push({
      body,
      cloth,
      clip,
      second,
      t,
      u,
      weight,
      parts,
      full: full.slice(),
      pose: pose.slice(),
      offsets: transforms.slice(),
    });
  }
  return pose;
}

export function expand(rom: Rom, words: Uint32Array) {
  if (!posed(words) || words.length < 20 || words.length > 0x20000) throw Error("Invalid pose header");
  const name = (at: number) => words.subarray(at, at + 4).join(".");
  const body = name(1),
    cloth = name(5);
  const { actor } = reader(rom);
  const parts = actor.pose(
    [body, name(9), words[17] ?? 0, words[13] ? name(13) : 0, words[18] ?? 0, words[19] ?? 0],
    cloth,
  );
  // Two skeletons with up to 12 joints each and eight skin matrices.
  const out = new Uint32Array(words.length + 32 * 12);
  const skin: number[] = [];
  let n = 0,
    joints = 0;
  for (let i = 20; i < words.length; ) {
    const h = words[i] ?? 0;
    const size = 1 + (h >>> 8);
    if (i + size > words.length) throw Error("Truncated pose command");
    if (h === SKIN) {
      if (skin.length === 8) throw Error("Too many skin matrices");
      skin.push(n + 1);
      out[n] = 0xc17;
      n += 13;
    } else if (h >= JOINT + 2 && h <= JOINT + 13) {
      const index = joints++ % parts.length;
      const values = parts[index];
      if (joints > 2 * parts.length || !values || h !== joint(index, parts.length))
        throw Error("Invalid pose joint");
      out[n++] = jointHeader(values.length);
      out.set(values, n);
      n += values.length;
    } else {
      out.set(words.subarray(i, i + size), n);
      n += size;
    }
    i += size;
  }
  if (joints !== 2 * parts.length || n > 0x20000) throw Error("Invalid pose size");
  const drawing = out.subarray(0, n);
  const matrices = actor.skin(drawing, parts, body, cloth);
  if (matrices.length !== skin.length) throw Error("Missing skin matrix");
  for (const [i, values] of matrices.entries()) {
    const at = skin[i];
    if (
      at === undefined ||
      (i % 2 === 0 && (skin[i + 1] !== at + 15 || drawing[at + 12] !== 0x110 || drawing[at + 13] !== 1))
    )
      throw Error("Invalid skin position");
    drawing.set(values, at);
  }
  return drawing;
}
