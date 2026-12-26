import { expect, test } from "bun:test";
import { expandedScene, MODEL_CONFIG, MODEL_LIGHTS, REUSE_LIGHTING } from "./commands.ts";
import { decodeDrawing } from "./stream.ts";

test("Hero setup restores all light registers and leaves adjacent commands untouched", () => {
  const values = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i);
  const camera = values(1, 16),
    view = values(17, 12);
  const transform = [0xc19, ...values(41, 12), 0x31b, ...values(53, 3), 0x12a, 56];
  const config = [MODEL_CONFIG, ...camera, 0xc17, ...view, MODEL_LIGHTS, ...values(29, 12), ...transform];
  // biome-ignore format: register and argument pairs
  const expected = [
    0x110, 0, 0x1016, ...camera, 0x110, 2, 0xc17, ...view,
    0x132, 29, 0x132, 30, 0x132, 31, 0x132, 32,
    0x130, 33, 0x131, 34, 0x129, 35, 0x160, 36,
    0x133, 37, 0x133, 38, 0x133, 39, 0x133, 40, ...transform,
  ];
  // An argument with the same value as a header is still just an argument.
  const next = [0x31c, 1, MODEL_CONFIG, 2];
  const source = Uint32Array.of(...next, ...config, ...next, ...config, ...next);
  const { drawing: restored, commands } = decodeDrawing(source);
  const scene = { map: "", place: 1, overlays: [], hero: [70, 132] as [number, number] };
  expect(expandedScene(scene, commands).hero).toEqual([85, 162]);
  expect(() => expandedScene({ ...scene, hero: [71, 132] }, commands)).toThrow("inside Hero");
  expect(() => expandedScene({ ...scene, hero: [70, 131] }, commands)).toThrow("inside Hero");
  expect(restored).toEqual(Uint32Array.of(...next, ...expected, ...next, ...expected, ...next));
  expect(decodeDrawing(restored).drawing).toBe(restored);
  expect(() => decodeDrawing(source.subarray(0, next.length + config.length - 1))).toThrow(
    "Invalid model configuration",
  );
  // Other commands may overwrite live registers between instances.
  const instance = [REUSE_LIGHTING, ...transform];
  const second = [...config];
  second[1] = 99;
  const repeated = Uint32Array.of(...config, ...next, ...instance, ...second, ...instance, ...instance);
  const full = Uint32Array.of(...config, ...next, ...config, ...second, ...second, ...second);
  expect(decodeDrawing(repeated).drawing).toEqual(decodeDrawing(full).drawing);
  expect(() => decodeDrawing(Uint32Array.from(instance))).toThrow("Missing model configuration");
  expect(() => expandedScene({ ...scene, hero: [66, 86] }, decodeDrawing(repeated).commands)).toThrow(
    "inside Hero",
  );
  repeated[66] = 0x1fe;
  expect(() => decodeDrawing(repeated)).toThrow("Invalid drawing command");
  source[next.length + 30] = 0xc17;
  expect(() => decodeDrawing(source)).toThrow("Invalid model configuration");
});
