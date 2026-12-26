import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unfold } from "@dqix/rom/unfold";
import { meshes } from "@dqix/wire/meshes";
import { DRAW_FROM_MEMORY, MODEL_BOUNDS } from "@dqix/wire/picture";
import { Geometry } from "../../client/src/render/geometry.ts";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";
import { inlineMesh, inlineScenery } from "./scenery.ts";
import { comparePictures } from "./story.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;

test("a model test saves the placement and starts an empty triangle", () => {
  // Leave a partial quad, then overwrite the live matrix after the test.
  // Restoring slot 0 must recover the placement before the temporary scale.
  const before = [0x110, 2, 0x31c, 123, 456, 0, 0x140, 1, 0x124, 0];
  const after = [0x15, 0x114, 0, 0x124, 0, 0x124, 1, 0x124, 1024];
  const draw = (...test: number[]) =>
    new Geometry().run(Uint32Array.of(...before, ...test, ...after), new Map());
  const current = draw(MODEL_BOUNDS);
  expect(current.count).toBe(1);
  expect(current.attributes[0]).toBe(0x30c1);
  expect(current.positions[4]).toBe(123);
  expect(current.positions[5]).toBe(456);
  expect(current).toEqual(
    draw(0x11, 0x31b, 8192, 8192, 8192, 0x129, 0x30c1, 0x140, 0, 0x41, 0x370, 0, 0, 0, 0x112, 1),
  );
});

test.skipIf(!DQIX_ROM)("zone lists never change the server's matrices or visibility", () => {
  const { rom } = loadProgram(DQIX_ROM);
  const out: number[] = [];
  let checked = 0;
  for (const [path, file] of rom.paths) {
    if (!path.startsWith("data/map/") || !path.endsWith(".amdj")) continue;
    for (const member of unfold(rom.file(file)))
      for (const data of member())
        for (const { start, size } of meshes(data)) {
          out.length = 0;
          inlineMesh(data.subarray(start, start + size), out);
          checked++;
        }
  }
  expect(checked).toBe(36632);
});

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
    const digest = (drawing: Uint32Array) => createHash("sha256").update(drawing).digest("hex");
    const kept = new Map<number, Uint8Array>();
    let frame = 0;
    // From 758bbc22 via normalizeBounds, after verifying the first
    // two full drawings against the frozen 4d47fe46 hashes.
    for (const [tick, boxes, shortCount, expected] of [
      [0, 26, 76, "763e91e7fb1630d2428ba77e36fdd2081400d4c04f7fd64700c6cc2d8518e779"],
      [30, 26, 76, "f9cbeb7938ef9cb9138eb1ef32f214db39c48054277d4bd3badf559782ec09ab"],
      [72, 26, 79, "138f5d19cb16591e7be5dc34894c7cf309b788a8660db8d81d8cd2815945ce46"],
      [210, 29, 20, "bf80cc364c875780cd7fd4db2d2cb55d1b74e500ef20a1b693cc1a711bd04900"],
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
      expect(digest(full.drawing)).toBe(expected);
      expect(local.run(drawing, lists)).toEqual(original.run(full.drawing, full.lists));
      if (tick !== 0) continue;
      const [at, next] = short;
      if (at === undefined || next === undefined) throw Error("Missing town scenery");
      const reversed = drawing.slice();
      reversed.set(drawing.subarray(next, next + 3), at);
      reversed.set(drawing.subarray(at, at + 3), next);
      expect(digest(inlineScenery({ ...picture, drawing: reversed }).drawing)).not.toBe(expected);
      const missing = Uint32Array.from([...drawing.subarray(0, at), ...drawing.subarray(at + 3)]);
      expect(digest(inlineScenery({ ...picture, drawing: missing }).drawing)).not.toBe(expected);
    }
    expect(viewers.misses).toBe(0);
  },
  20000,
);
