import { DRAW_FROM_MEMORY } from "@dqix/wire/model/reference";
import { COMMAND_WORDS } from "@dqix/wire/picture";
import type { Update } from "@dqix/wire/stream";

export type ReferencePicture = Update & { lists: Map<number, Uint8Array> };

// Only vertex attributes and primitives are safe here. A matrix, visibility
// test or other command would require keeping a server-side effect as well.
export function inlineMesh(data: Uint8Array, out: number[]) {
  const words = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
  for (let j = 0; j < words.length; ) {
    const packed = words[j++] ?? 0;
    for (let shift = 0; shift < 32; shift += 8) {
      const op = (packed >>> shift) & 255;
      if (!op) continue;
      const n = COMMAND_WORDS[op];
      if (n === undefined || j + n > words.length || (op !== 0x40 && op !== 0x41 && (op < 0x20 || op > 0x27)))
        throw Error("Unexpected mesh command");
      out.push(op | (n << 8));
      for (let k = 0; k < n; k++) out.push(words[j++] ?? 0);
    }
  }
}

// The reference game sent lists below the FIFO's DMA threshold inline.
// Replay only these lists in place and undo the shift in the Hero's range.
// Keep the original digests for every other byte, including cached long lists.
export function inlineScenery(
  picture: ReferencePicture,
  kept: ReferencePicture["lists"] = new Map(),
): ReferencePicture {
  const { drawing, lists, scene } = picture;
  const out: number[] = [];
  let begin = 0,
    end = 0;
  for (let i = 0; i < drawing.length; ) {
    if (i === scene.hero?.[0]) begin = out.length;
    const header = drawing[i] ?? 0;
    const next = i + 1 + (header >>> 8);
    if ((header & 255) === DRAW_FROM_MEMORY) {
      const address = drawing[i + 1] ?? 0;
      const data = lists.get(address);
      if (!data?.length || data.length !== drawing[i + 2]) throw Error("Missing drawing list");
      if (data.length < 256) {
        inlineMesh(data, out);
        i = next;
      } else {
        // A map change can reuse a short list's address for a long one.
        // Recreate first-use order in the frozen 600-picture cache.
        // Each story scenario is shorter than its eviction window.
        kept.set(address, data);
      }
    }
    while (i < next) out.push(drawing[i++] ?? 0);
    if (i === scene.hero?.[1]) end = out.length;
  }
  for (const [address, data] of lists)
    if (data.length >= 256 && kept.get(address) !== data) throw Error("Unexpected cached list");
  for (const address of kept.keys()) if (!lists.has(address)) throw Error("Lost cached list");
  return {
    ...picture,
    scene: scene.hero ? { ...scene, hero: [begin, end] } : scene,
    drawing: Uint32Array.from(out),
    lists: kept,
  };
}
