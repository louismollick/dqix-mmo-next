import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { unfold } from "@dqix/rom/unfold";
import { meshes } from "@dqix/wire/meshes";
import { DRAW_FROM_MEMORY } from "@dqix/wire/picture";
import { Geometry } from "../../client/src/render/geometry.ts";
import { BUTTONS, Console, loadProgram } from "../src/console.ts";
import { inlineMesh, inlineScenery } from "./scenery.ts";
import { comparePictures } from "./story.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;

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
  "town meshes render from the ROM through a camera turn",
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
    // Complete original drawings from 4d47fe46, including the Hero and the following commands.
    for (const [tick, expected] of [
      [0, "5ef75b82fe701c033eb7cc283e56bd2aa3bbebd5efa40379c10a9a838efe8595"],
      [30, "be8d2ffb56d78a91a43395a95ff3d17cf4ce7b36e64e8e84848075279800fbce"],
    ] as const) {
      for (let i = 0; i < tick; i++) c.frame({ buttons: BUTTONS.l });
      const picture = viewers.check(c, tick);
      const { drawing, lists } = picture;
      const short: number[] = [];
      for (let i = 0; i < drawing.length; i += 1 + ((drawing[i] ?? 0) >>> 8))
        if (drawing[i] === (0x200 | DRAW_FROM_MEMORY) && (drawing[i + 2] ?? 0) < 256) short.push(i);
      expect(short).toHaveLength(76);
      const full = inlineScenery(picture);
      expect(digest(full.drawing)).toBe(expected);
      expect(local.run(drawing, lists)).toEqual(original.run(full.drawing, full.lists));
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
