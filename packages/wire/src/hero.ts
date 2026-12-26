// Hero configuration records use normal delta framing so repeated cameras
// and transforms can still use sparse matrix copies. See SubmitHeroConfig.
export const HERO_CONFIG = 0x10f4;
export const HERO_LIGHTS = 0xcf4;
const LIGHTS = [0x132, 0x132, 0x132, 0x132, 0x130, 0x131, 0x129, 0x160, 0x133, 0x133, 0x133, 0x133];

/** Restore the exact command sequence before rendering, projection or portrait capture. */
export function expandConfigs<T extends ArrayBufferLike>(words: Uint32Array<T>) {
  let count = 0;
  for (let i = 0; i < words.length; i += 1 + ((words[i] ?? 0) >>> 8)) {
    if (words[i] !== HERO_CONFIG) continue;
    if (
      words[i + 17] !== 0xc17 ||
      words[i + 30] !== HERO_LIGHTS ||
      words[i + 43] !== 0xc19 ||
      words[i + 56] !== 0x31b ||
      words[i + 60] !== 0x12a ||
      i + 62 > words.length
    )
      throw Error("Invalid Hero configuration");
    count++;
  }
  if (!count) return words;
  const length = words.length + 15 * count;
  if (length > 0x20000) throw Error("Oversized Hero drawing");
  const out = new Uint32Array(length);
  let start = 0,
    to = 0;
  for (let i = 0; i < words.length; i += 1 + ((words[i] ?? 0) >>> 8)) {
    if (words[i] !== HERO_CONFIG) continue;
    out.set(words.subarray(start, i), to);
    to += i - start;
    out.set([0x110, 0, 0x1016], to);
    out.set(words.subarray(i + 1, i + 17), to + 3);
    out.set([0x110, 2], to + 19);
    out.set(words.subarray(i + 17, i + 30), to + 21);
    to += 34;
    for (const [j, header] of LIGHTS.entries()) {
      out[to++] = header;
      out[to++] = words[i + 31 + j] ?? 0;
    }
    start = i + 43;
  }
  out.set(words.subarray(start), to);
  return out;
}
