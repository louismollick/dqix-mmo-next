import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unfold } from "@dqix/rom/unfold";
import { meshes } from "@dqix/wire/meshes";
import { DRAW_FROM_MEMORY, MODEL_BOUNDS } from "@dqix/wire/picture";
import { Geometry } from "../../client/src/render/geometry.ts";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";
import { inlineMesh, inlineScenery, normalizeSetup } from "./scenery.ts";
import { comparePictures, withoutTrackingReads } from "./story.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;

test("a model test saves the placement and starts an empty triangle", () => {
  // Leave a partial quad, then overwrite the live matrix after the test.
  // Restoring slot 0 must recover the placement before the temporary scale.
  const before = [0x110, 2, 0x31c, 123, 456, 0, 0x140, 1, 0x124, 0];
  const after = [0x15, 0x114, 0, 0x124, 0, 0x124, 1, 0x124, 1024];
  const draw = (...test: number[]) =>
    new Geometry().run({
      drawing: Uint32Array.of(...before, ...test, ...after),
      lists: new Map(),
      models: new Map(),
    });
  const current = draw(MODEL_BOUNDS);
  expect(current.count).toBe(1);
  expect(current.attributes[0]).toBe(0x30c1);
  expect(current.positions[4]).toBe(123);
  expect(current.positions[5]).toBe(456);
  expect(current).toEqual(
    draw(0x11, 0x31b, 8192, 8192, 8192, 0x129, 0x30c1, 0x140, 0, 0x41, 0x370, 0, 0, 0, 0x112, 1),
  );
});

test("the reference drops only overwritten terms of a complete skin blend", () => {
  const start = [0x110, 0, 0x113, 1, 0x15, 0x110, 2];
  const term = [0x114, 7, 0x110, 1, 0xc19, ...Array(12).fill(3), 0x110, 2, 0x91a, ...Array(9).fill(4)];
  const blend = [0xc17, ...Array(12).fill(5), 0x110, 1, 0xc17, ...Array(12).fill(6)];
  const finish = [0x110, 0, 0x114, 1, 0x110, 2, 0x113, 13];
  const current = Uint32Array.of(...start, ...blend, ...finish);
  const old = Uint32Array.of(...start, ...term, ...term, ...blend, ...finish);
  const normalize = (drawing: Uint32Array) =>
    normalizeSetup({
      drawing,
      scene: { hero: [0, drawing.length], overlays: [], map: "", place: 0 },
      frame: 1,
      input: 0,
      movie: null,
      sound: [],
      ghosts: [],
      guests: [],
      textures: [],
      lists: new Map(),
      models: new Map(),
      memory: [],
    });
  expect(normalize(old)).toEqual(normalize(current));
  expect(normalize(old.subarray(0, -2)).drawing).toHaveLength(old.length - 2);
  old[start.length + 2 * term.length + 1] = 100;
  expect(normalize(old).drawing).not.toEqual(current);
  old[start.length + 4] = 0xc17;
  expect(normalize(old).drawing).toHaveLength(old.length);
});

test.skipIf(!DQIX_ROM)("unflagged meshes only set vertex attributes and draw primitives", () => {
  const { rom } = loadProgram(DQIX_ROM);
  const out: number[] = [];
  let checked = 0,
    short = 0;
  for (const file of rom.paths.values()) {
    for (const member of unfold(rom.file(file)))
      for (const data of member())
        for (const { start, size, flags } of meshes(data)) {
          if (flags & 8) continue;
          out.length = 0;
          inlineMesh(data.subarray(start, start + size), out);
          checked++;
          if (size < 256) short++;
        }
  }
  expect(checked).toBe(56164);
  expect(short).toBe(30400);
});

// Repack the historical inline spans with one opcode per word. Comparing
// the resulting draw items checks state, vertex data and draw order without
// depending on the ROM's packing, padding or original addresses.
function repack(full: Uint32Array, lists: ReadonlyMap<number, Uint8Array>, spans: Map<number, number>) {
  const packed = new Map(lists);
  const drawing: number[] = [];
  for (let i = 0; i < full.length; ) {
    const length = spans.get(drawing.length);
    if (!length) {
      drawing.push(full[i++] ?? 0);
      continue;
    }
    const end = i + length;
    const words: number[] = [];
    while (i < end) {
      const header = full[i++] ?? 0;
      words.push(header & 255, ...full.subarray(i, i + (header >>> 8)));
      i += header >>> 8;
    }
    const bytes = new Uint8Array(Uint32Array.from(words).buffer);
    const id = drawing.length + 1;
    packed.set(id, bytes);
    drawing.push(0x200 | DRAW_FROM_MEMORY, id, bytes.length);
  }
  return { drawing: Uint32Array.from(drawing), lists: packed };
}

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "local meshes follow a camera turn, walking and a change of map",
  () => {
    const program = loadProgram(DQIX_ROM);
    const save = readFileSync(join(DQIX_PARTY_SAVES, "t0.sav"));
    const c = new Console(program, { save, bootTime: 1760000000 });
    for (let i = 0; i < 2000 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
    for (let i = 0; i < 121; i++) c.frame({ buttons: 0 });
    const viewers = comparePictures(program);
    const local = new Geometry();
    const original = new Geometry();
    const digest = (picture: ReturnType<typeof inlineScenery>) =>
      createHash("sha256").update(withoutTrackingReads(picture).drawing).digest("hex");
    const kept = new Map<number, Uint8Array>();
    let frame = 0;
    // Rechecked the previous four digests on the frozen server, then
    // removed only complete tracking reads from that same output.
    for (const [tick, boxes, shortCount, expected] of [
      [0, 26, 79, "024cd3363dc3e9d14831388471e5b8077d1c3119190f63568e918e0a7eb014ed"],
      [30, 26, 79, "a45706093bfef37eff7083e0eea5a688f63f6d3ea6673c03f3fd9422501ae2cb"],
      [72, 26, 82, "52a2ef5f3afa1af1bd8db3347e82555d98e51dec5eac63061a9039e6dca6ec2f"],
      [210, 29, 22, "496f57352a504cb7195c7223886e948bfc46cbebec1e02208479e33db7775959"],
    ] as const) {
      while (frame < tick) {
        frame++;
        c.frame({ buttons: frame <= 30 ? BUTTONS.l : frame <= 175 ? BUTTONS.left : 0 });
      }
      const picture = viewers.check(c, tick);
      const { drawing, lists } = picture;
      const short: number[] = [];
      let tested = 0;
      for (let i = 0; i < drawing.length; i += 1 + ((drawing[i] ?? 0) >>> 8)) {
        if (drawing[i] === MODEL_BOUNDS) tested++;
        if (drawing[i] === (0x200 | DRAW_FROM_MEMORY) && (drawing[i + 2] ?? 0) < 256) short.push(i);
      }
      expect(tested).toBe(boxes);
      expect(short).toHaveLength(shortCount);
      const full = inlineScenery(picture, kept);
      expect(normalizeSetup(full)).toBe(full);
      expect(digest(full)).toBe(expected);
      const spans = new Map<number, number>();
      for (const at of short) {
        const bytes = lists.get(drawing[at + 1] ?? 0);
        if (!bytes) throw Error("Missing short list");
        const inline: number[] = [];
        inlineMesh(bytes, inline);
        spans.set(at, inline.length);
      }
      const reference = repack(full.drawing, full.lists, spans);
      expect(local.run(picture)).toEqual(original.run({ ...reference, models: new Map() }));
      if (tick !== 0) continue;
      const span = picture.scene.hero;
      const originalSpan = full.scene.hero;
      if (!span || !originalSpan) throw Error("Missing field Hero");
      expect(short.filter((i) => i >= span[0] && i < span[1])).toHaveLength(2);
      expect(originalSpan[1] - originalSpan[0]).toBe(span[1] - span[0] + 100);
      const [at, next] = short;
      if (at === undefined || next === undefined) throw Error("Missing town scenery");
      const reversed = drawing.slice();
      reversed.set(drawing.subarray(next, next + 3), at);
      reversed.set(drawing.subarray(at, at + 3), next);
      expect(digest(inlineScenery({ ...picture, drawing: reversed }))).not.toBe(expected);
      const missing = Uint32Array.from([...drawing.subarray(0, at), ...drawing.subarray(at + 3)]);
      expect(digest(inlineScenery({ ...picture, drawing: missing }))).not.toBe(expected);
    }
    expect(viewers.misses).toBe(0);
  },
  20000,
);
