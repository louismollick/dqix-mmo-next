import { expect, test } from "bun:test";
import { MODEL } from "@dqix/wire/model";
import { drawingRange, ModelResources } from "@dqix/wire/model/drawing";
import { DRAW_FROM_MEMORY } from "@dqix/wire/picture";
import { Geometry } from "./geometry.ts";
import { JOINT_WORDS, meshOf, NO_CORNER } from "./mesh.ts";

const bytes = (...words: number[]) => new Uint8Array(Uint32Array.from(words).buffer);
const list = (id: number, data: Uint8Array) => [0x200 | DRAW_FROM_MEMORY, id, data.length];

test("a reused list keeps geometry but takes new material and inherited colour and UV on each draw", () => {
  const data = bytes(0x24242440, 0, 0, 1, 1024, 0x41);
  const draw = list(7, data);
  const geometry = new Geometry();
  const lists = new Map([[7, data]]);
  const models = new Map();
  const picture = geometry.run({
    drawing: Uint32Array.of(
      0x129,
      0x1f00c1,
      0x120,
      31,
      0x122,
      7,
      0x133,
      123,
      ...draw,
      0x130,
      0x8000 | 992,
      0x122,
      8,
      0x133,
      456,
      ...draw,
    ),
    lists,
    models,
  });
  const [a, b] = picture.meshes;
  expect(picture.vertexCount).toBe(0);
  expect(a?.mesh).toBe(b?.mesh);
  expect(a?.mesh.vertices[0]?.colour).toBeUndefined();
  expect(a?.inherited).toEqual(Int32Array.of(7, 0, 7, 0, 31, 0, 0, 0));
  expect(b?.inherited).toEqual(Int32Array.of(8, 0, 8, 0, 0, 31, 0, 0));
  expect(a?.lights[16]).toBe(123);
  expect(b?.lights[16]).toBe(456);
  expect(b?.material[0]).toBe(992);
  const next = geometry.run({ drawing: Uint32Array.from(draw), lists, models });
  expect(next.meshes[0]?.mesh).toBe(a?.mesh);
  lists.set(7, bytes(0x24242440, 0, 0, 2, 1024, 0x41));
  expect(
    geometry.run({ drawing: Uint32Array.from(draw), lists, models }).meshes[0]?.mesh.vertices[1]?.x,
  ).toBe(128);
});

test("restores and scales inside a mesh leave the position, direction and attributes for later primitives", () => {
  const data = bytes(0x14242440, 0, 0, 1, 4, 0x2422201b, 8192, 4096, 4096, 31, 77, 1024, 0x41);
  const picture = new Geometry().run({
    drawing: Uint32Array.of(
      0x110,
      2,
      0x31c,
      123,
      0,
      0,
      0x113,
      4,
      0x15,
      0x129,
      0x1f00c0,
      ...list(1, data),
      0x140,
      0,
      0x124,
      1,
      0x124,
      2,
      0x124,
      1024,
    ),
    lists: new Map([[1, data]]),
    models: new Map(),
  });
  const draw = picture.meshes[0];
  expect(draw?.mesh.vertices.map((v) => v.joint)).toEqual([0, 0, 1]);
  expect(draw?.matrices[JOINT_WORDS]).toBe(8192);
  expect(draw?.matrices[JOINT_WORDS + 12]).toBe(123);
  expect(draw?.matrices[JOINT_WORDS + 16]).toBe(4096);
  expect(picture.positions[0]).toBe(123 + 128);
  expect(picture.colours[0]).toBe(31);
  expect(picture.coordinates[0]).toBe(77);
});

test("strips alternate triangle winding and keep the perimeter of each quad", () => {
  const mesh = meshOf(bytes(0x24242440, 2, 0, 1, 2, 0x24404124, 3, 3, 4, 0x24242424, 5, 6, 7, 8, 0x4124, 9));
  expect(mesh.corners).toEqual([0, 1, 2, NO_CORNER, 2, 1, 3, NO_CORNER, 4, 5, 7, 6, 6, 7, 9, 8]);
});

test("an inline model mesh restores a slot for equipment and a skipped bind leaves the registers alone", () => {
  // A single-part model, one material and one short matrix-bearing mesh.
  const mesh = Uint32Array.of(0x24244014, 4, 0, 0, 1, 0x4124, 1024);
  const bytes = new Uint8Array(176 + mesh.byteLength);
  const words = new Uint32Array(bytes.buffer);
  words.set([bytes.length, 72, 80, 144]);
  words.set([4096, 4096], 7);
  bytes[22] = 3; // the only texture transform in the game
  bytes[72] = 1;
  function item(at: number, offset: number) {
    words.set([256, 8 << 16, 4, offset], at / 4);
  }
  item(84, 20);
  item(144, 16);
  words.set([8, 16, mesh.byteLength], 41);
  words.set(mesh, 44);
  function part(bind: boolean, colour: number, polygon: number) {
    const defaults = [colour, 0, polygon];
    const fields = [
      7,
      0,
      1,
      ...defaults,
      +bind << 16,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      7,
      0,
      7,
      ...defaults,
      0,
      7,
      1,
      0,
      0,
      0,
      bytes.length,
      0,
    ];
    return [MODEL | (fields.length << 8), ...fields];
  }
  const drawing = Uint32Array.of(
    0x110,
    2,
    0x31c,
    123,
    0,
    0,
    0x113,
    4,
    0x15,
    ...part(true, 31, 0x1f00c0),
    0x113,
    4,
    ...part(true, 992, 0),
    ...part(false, 0, 0),
    0x140,
    0,
    0x124,
    1,
  );
  const loader = new ModelResources({ model: () => bytes.slice() });
  const partDrawing = { drawing, lists: new Map(), models: loader.resolve(drawing) };
  const picture = new Geometry().run(partDrawing);
  expect(picture.meshes).toHaveLength(2);
  const [body, equipment] = picture.meshes;
  expect(equipment?.mesh).toBe(body?.mesh);
  expect(equipment?.matrices[12]).toBe(123);
  expect(equipment?.material[0]).toBe(31);
  expect(equipment?.attributes).toBe(0x1f00c0);
  expect(picture.positions[0]).toBe(187);
  const cropped = drawingRange(partDrawing, 9, drawing.length);
  expect(new Geometry().run(cropped).meshes[0]?.mesh).toBe(body?.mesh);
  expect(new Geometry().run({ ...partDrawing, models: loader.resolve(drawing) }).meshes[0]?.mesh).toBe(
    body?.mesh,
  );

  // Returning after a missing picture under a different handle keeps the parsed mesh.
  loader.resolve(new Uint32Array());
  const moved = drawing.map((word) => (word === 7 ? 17 : word));
  expect(
    new Geometry().run({ ...partDrawing, drawing: moved, models: loader.resolve(moved) }).meshes[0]?.mesh,
  ).toBe(body?.mesh);

  // The same address can be rebound during one picture.
  const changed = drawing.slice();
  changed[changed.length - 4 - 6] = 2;
  const rebound = new Geometry().run({ ...partDrawing, drawing: changed, models: loader.resolve(changed) });
  expect(rebound.meshes[0]?.mesh).toBe(body?.mesh);
  expect(rebound.meshes[1]?.mesh).not.toBe(body?.mesh);
});
