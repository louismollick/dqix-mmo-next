import { expect, test } from "bun:test";
import { expandConfigs, HERO_CONFIG, HERO_LIGHTS } from "./hero.ts";

test("Hero setup restores all light registers and leaves adjacent commands untouched", () => {
  const values = (first: number, count: number) => Array.from({ length: count }, (_, i) => first + i);
  const camera = values(1, 16),
    view = values(17, 12);
  const transform = [0xc19, ...values(41, 12), 0x31b, ...values(53, 3), 0x12a, 56];
  const config = [HERO_CONFIG, ...camera, 0xc17, ...view, HERO_LIGHTS, ...values(29, 12), ...transform];
  // biome-ignore format: register and argument pairs
  const expected = [
    0x110, 0, 0x1016, ...camera, 0x110, 2, 0xc17, ...view,
    0x132, 29, 0x132, 30, 0x132, 31, 0x132, 32,
    0x130, 33, 0x131, 34, 0x129, 35, 0x160, 36,
    0x133, 37, 0x133, 38, 0x133, 39, 0x133, 40, ...transform,
  ];
  // An argument with the same value as a header is still just an argument.
  const next = [0x31c, 1, HERO_CONFIG, 2];
  const source = Uint32Array.of(...next, ...config, ...next, ...config, ...next);
  const restored = expandConfigs(source);
  expect(restored).toEqual(Uint32Array.of(...next, ...expected, ...next, ...expected, ...next));
  expect(expandConfigs(restored)).toBe(restored);
  expect(() => expandConfigs(source.subarray(0, next.length + config.length - 1))).toThrow(
    "Invalid Hero configuration",
  );
  source[next.length + 30] = 0xc17;
  expect(() => expandConfigs(source)).toThrow("Invalid Hero configuration");
});
