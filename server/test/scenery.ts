import { DRAW_FROM_MEMORY } from "@dqix/wire/model/reference";
import { COMMAND_WORDS, MODEL_BOUNDS } from "@dqix/wire/picture";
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
        // Recreate first-use order in the old cache. Each story scenario
        // is shorter than the decoder's 600-picture eviction window.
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

// A former skin blend temporarily loaded each uncached bone with the
// projection set to identity. Both live matrices were replaced before
// any vertices. Match the entire setup and restore around those terms.
// Keep both final matrices, all slots used by the blend and its order.
function afterBones(w: Uint32Array, i: number) {
  if (
    w[i + 1] !== 0 ||
    w[i + 2] !== 0x113 ||
    w[i + 3] !== 1 ||
    w[i + 4] !== 0x15 ||
    w[i + 5] !== 0x110 ||
    w[i + 6] !== 2
  )
    return i;
  let j = i + 7;
  while (
    w[j] === 0x114 &&
    w[j + 2] === 0x110 &&
    w[j + 3] === 1 &&
    w[j + 4] === 0xc19 &&
    w[j + 17] === 0x110 &&
    w[j + 18] === 2 &&
    w[j + 19] === 0x91a
  )
    j += 29;
  if (
    j === i + 7 ||
    w[j] !== 0xc17 ||
    w[j + 13] !== 0x110 ||
    w[j + 14] !== 1 ||
    w[j + 15] !== 0xc17 ||
    w[j + 28] !== 0x110 ||
    w[j + 29] !== 0 ||
    w[j + 30] !== 0x114 ||
    w[j + 31] !== 1 ||
    w[j + 32] !== 0x110 ||
    w[j + 33] !== 2 ||
    w[j + 34] !== 0x113 ||
    j + 35 >= w.length
  )
    return i;
  return j;
}

// Only collapse redundant bone calculations and the precise former
// push/scale/empty triangle/test/pop sequence. Mesh decisions must match.
export function normalizeSetup(picture: ReferencePicture): ReferencePicture {
  const { drawing, scene } = picture;
  const out: number[] = [];
  let begin = 0,
    end = 0;
  for (let i = 0; i < drawing.length; ) {
    if (i === scene.hero?.[0]) begin = out.length;
    const header = drawing[i] ?? 0;
    const blend = header === 0x110 ? afterBones(drawing, i) : i;
    if (blend !== i) {
      out.push(...drawing.subarray(i, i + 7));
      i = blend;
    } else if (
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
