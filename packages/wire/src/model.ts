/** MODEL is one length-prefixed command. Handles are local to the drawing.
 * Header, model, context flags, drawing defaults, part, hook, upright axis,
 * joint/material cache keys, then joint source, material source and visibility.
 * Each source names its own model and clips so a shared pose needs no previous frame.
 * Resource suffixes carry handle, file, member, part, offset, length, patch word count and patch words.
 * Clip times and weights have 12 fractional bits. Track entries are packed u16 pairs.
 */
export const MODEL = 0xf1;

export type ModelResource = {
  file: number;
  member: number;
  part: number;
  offset: number;
  length: number;
  /** Alternating word offset and replacement value, relative to the resource. */
  changes: number[];
};

export type ModelRecord = ReturnType<typeof readModel>;

export function readModel(
  words: Uint32Array,
  start = 0,
  resource?: (handle: number, ref: ModelResource) => void,
) {
  const header = words[start] ?? 0;
  let i = start + 1;
  const end = i + (header >>> 8);
  if ((header & 255) !== MODEL || end > words.length) throw Error("Invalid MODEL");
  function next() {
    if (i >= end) throw Error("Short MODEL");
    return words[i++] ?? 0;
  }
  function defaults() {
    return { diffuse: next(), specular: next(), polygon: next() };
  }
  function clips() {
    const n = next();
    if (n > (end - i) / 5) throw Error("Invalid clip count");
    return Array.from({ length: n }, () => {
      const handle = next(),
        time = next() | 0,
        weight = next() | 0,
        texture = next();
      const count = next();
      if (count > 255 || count > 2 * (end - i)) throw Error("Invalid track count");
      const tracks = new Uint16Array(words.buffer, words.byteOffset + i * 4, count);
      i += (count + 1) >> 1;
      return { handle, time, weight, texture, tracks };
    });
  }
  const model = next(),
    flags = next(),
    config = next(),
    inline = !!next();
  const global = defaults();
  const part = next();
  const single =
    part === 0xffffffff
      ? undefined
      : { material: part & 255, mesh: (part >>> 8) & 255, bind: !!(part >>> 16) };
  const hook = next(),
    refresh = !!next();
  const upright = [next() | 0, next() | 0, next() | 0];
  const jointArray = next(),
    materialArray = next();
  const joints = { model: next(), clips: clips() };
  const materials = { model: next(), ...defaults(), clips: clips() };
  const visibility = clips();
  while (i < end) {
    const handle = next(),
      file = next(),
      member = next(),
      part = next(),
      offset = next(),
      length = next(),
      count = next();
    if (count % 2 || count > end - i) throw Error("Invalid model changes");
    resource?.(handle, {
      file,
      member,
      part,
      offset,
      length,
      changes: Array.from(words.subarray(i, i + count)),
    });
    i += count;
  }
  if (i !== end) throw Error("Invalid MODEL length");
  return {
    model,
    flags,
    config,
    inline,
    ...global,
    single,
    hook,
    refresh,
    upright,
    jointArray,
    materialArray,
    joints,
    materials,
    visibility,
    end,
  };
}
