import type { ArtIndex } from "@dqix/wire/art";
import { pack } from "@dqix/wire/pose";
import type { Console } from "./console.ts";

// Only sample a visible field drawing. An unsupported draw
// falls back to the exact commands when any joint fails verification.
const recent = new WeakMap<Console, { full: Uint8Array; pose: Uint32Array }>();
export function motion(c: Console, art: ArtIndex, full: Uint32Array) {
  const old = recent.get(c);
  const bytes = new Uint8Array(full.buffer, full.byteOffset, full.byteLength);
  if (old && !Buffer.compare(bytes, old.full)) return old.pose.slice();
  try {
    const pose = sample(c, art, full);
    // The game reuses the input buffer and Ghosts remap the output's mesh
    // addresses. Keep private copies of both sides of the verified pair.
    if (pose) recent.set(c, { full: bytes.slice(), pose: pose.slice() });
    return pose;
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
    for (const o of c.origins.overlapping(p, p + n)) {
      const key = art.members.get(o.archive);
      if (key && o.start <= p && o.end >= p + n) return `${key}.${o.offset + p - o.start}.${n}`;
    }
    throw Error("Missing asset");
  };
  // Older runtimes have only the range. Send their full drawing instead
  // of guessing which of the live animation clocks produced that buffer.
  const state = c.game.DrawnHeroState?.();
  if (!state) return;
  const field = (offset: number) => c.view.getUint32(state + offset, true);
  const model = (p: number) => ref(p, word(p));
  const clip = (p: number) => ref(p, word(p - 60) - 68);
  const count = field(44);
  if (count < 22 || count > 32) return;
  return pack(art.rom, full, {
    transforms: new Uint32Array(c.memory.buffer, state + 48, count),
    body: model(field(16)),
    cloth: model(field(20)),
    clip: clip(field(24)),
    second: field(28) ? clip(field(28)) : "",
    t: field(32),
    u: field(36),
    weight: field(40),
  });
}
