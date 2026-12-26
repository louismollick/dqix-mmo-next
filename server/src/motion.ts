import { type ArtIndex, firstEndingAfter } from "@dqix/wire/art";
import { pack } from "@dqix/wire/pose";
import type { Console } from "./console.ts";

// Only sample a visible field drawing. An unsupported draw
// falls back to the exact commands when any joint fails verification.
export function motion(c: Console, art: ArtIndex, full: Uint32Array) {
  try {
    return sample(c, art, full);
  } catch {
    // Missing assets, unsupported clips and verification failures use full commands.
    return;
  }
}

function sample(c: Console, art: ArtIndex, full: Uint32Array) {
  const word = (p: number) => {
    if (p < 0x02000000 || p >= 0x02400000) throw Error("Missing actor");
    return c.view.getUint32(p, true);
  };
  const ref = (p: number, n: number) => {
    // Origins do not overlap. Only the span containing the first byte can cover the asset.
    const { ranges } = c.origins;
    const o = ranges[firstEndingAfter(ranges, p)];
    if (!o || n <= 0 || o.start > p || o.end < p + n) throw Error("Missing asset");
    const key = art.members.get(o.archive);
    if (!key) throw Error("Missing asset");
    return `${key}.${o.offset + p - o.start}.${n}`;
  };
  // Older runtimes have only the range. Send their full drawing instead
  // of guessing which of the live animation clocks produced that buffer.
  const state = c.game.DrawnHeroState?.();
  if (!state) return;
  const field = (offset: number) => c.view.getUint32(state + offset, true);
  const model = (p: number) => ref(p, word(p));
  const clip = (p: number) => ref(p, word(p - 60) - 68);
  const count = field(36);
  if (count < 22 || count > 32) return;
  return pack(art.rom, full, {
    transforms: new Uint32Array(c.memory.buffer, state + 40, count),
    body: model(field(8)),
    cloth: model(field(12)),
    clip: clip(field(16)),
    second: field(20) ? clip(field(20)) : "",
    t: field(24),
    u: field(28),
    weight: field(32),
  });
}
