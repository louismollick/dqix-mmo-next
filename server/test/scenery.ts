import { COMMAND_WORDS, DRAW_FROM_MEMORY, MODEL_BOUNDS } from "@dqix/wire/picture";
import type { Update } from "@dqix/wire/stream";

// Zone meshes can colour and emit vertices. A matrix, visibility test or
// other command here would require keeping a server-side effect as well.
export function inlineMesh(data: Uint8Array, out: number[]) {
  const words = new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
  for (let j = 0; j < words.length; ) {
    const packed = words[j++] ?? 0;
    for (let shift = 0; shift < 32; shift += 8) {
      const op = (packed >>> shift) & 255;
      if (!op) continue;
      const n = COMMAND_WORDS[op];
      if (n === undefined || j + n > words.length || (op !== 0x40 && op !== 0x41 && (op < 0x20 || op > 0x27)))
        throw Error("Unexpected scenery command");
      out.push(op | (n << 8));
      for (let k = 0; k < n; k++) out.push(words[j++] ?? 0);
    }
  }
}

// The reference game sent lists below the FIFO's DMA threshold inline.
// Replay only these lists in place and undo the shift in the Hero's range.
// Keep the original digests for every other byte, including cached long lists.
export function inlineScenery(picture: Update, kept: Update["lists"] = new Map()): Update {
  const { drawing, lists, scene } = picture;
  const out: number[] = [];
  let hero = scene.hero;
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i] ?? 0;
    const next = i + 1 + (header >>> 8);
    if ((header & 255) === DRAW_FROM_MEMORY) {
      const address = drawing[i + 1] ?? 0;
      const data = lists.get(address);
      if (!data?.length || data.length !== drawing[i + 2]) throw Error("Missing drawing list");
      if (data.length < 256) {
        inlineMesh(data, out);
        if (scene.hero && i < scene.hero[1]) {
          if (i >= scene.hero[0]) throw Error("Scenery inside Hero");
          const added = out.length - next;
          hero = [scene.hero[0] + added, scene.hero[1] + added];
        }
        i = next;
        continue;
      }
      // A map change can reuse a short list's address for a long one.
      // Recreate first-use order in the old cache. Each story scenario
      // is shorter than the decoder's 600-picture eviction window.
      kept.set(address, data);
    }
    for (let j = i; j < next; j++) out.push(drawing[j] ?? 0);
    i = next;
  }
  for (const [address, data] of lists)
    if (data.length >= 256 && kept.get(address) !== data) throw Error("Unexpected cached list");
  for (const address of kept.keys()) if (!lists.has(address)) throw Error("Lost cached list");
  return {
    ...picture,
    scene: hero ? { ...scene, hero } : scene,
    drawing: Uint32Array.from(out),
    lists: kept,
  };
}

// The old build sent all six box coordinates and the temporary scale.
// Only normalize the precise push/scale/empty triangle/test/pop sequence.
// Every other command, including the decision to draw each mesh, must match.
export function normalizeBounds(picture: Update): Update {
  const { drawing, scene } = picture;
  const out: number[] = [];
  let begin = 0,
    end = 0;
  for (let i = 0; i < drawing.length; ) {
    if (i === scene.hero?.[0]) begin = out.length;
    const header = drawing[i] ?? 0;
    if (
      header === 0x11 &&
      drawing[i + 1] === 0x31b &&
      drawing[i + 2] === drawing[i + 3] &&
      drawing[i + 2] === drawing[i + 4] &&
      drawing[i + 5] === 0x129 &&
      drawing[i + 6] === 0x30c1 &&
      drawing[i + 7] === 0x140 &&
      drawing[i + 8] === 0 &&
      drawing[i + 9] === 0x41 &&
      drawing[i + 10] === 0x370 &&
      drawing[i + 14] === 0x112 &&
      drawing[i + 15] === 1
    ) {
      out.push(MODEL_BOUNDS);
      i += 16;
    } else {
      const next = i + 1 + (header >>> 8);
      while (i < next) out.push(drawing[i++] ?? 0);
    }
    if (i === scene.hero?.[1]) end = out.length;
  }
  if (out.length === drawing.length) return picture;
  return {
    ...picture,
    scene: scene.hero ? { ...scene, hero: [begin, end] } : scene,
    drawing: Uint32Array.from(out),
  };
}
