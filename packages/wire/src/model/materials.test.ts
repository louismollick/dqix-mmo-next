import { expect, test } from "bun:test";
import { Material, material, materialClip, textureSet } from "./materials.ts";

test("the specular and emission masks follow separate material flags", () => {
  const d = new DataView(new ArrayBuffer(44));
  for (const [flags, mask] of [
    [256, 0x8000],
    [512, 0xffff],
    [1024, 0xffff8000],
  ] as const) {
    d.setUint16(30, flags, true);
    expect(material(d, 0).specularMask >>> 0).toBe(mask);
  }
});

test("a texture key changes the dimensions used by subsequent UV transforms", () => {
  // One image with a 16-byte zero name and no palette change.
  const tex = new DataView(new ArrayBuffer(112));
  tex.setUint16(14, 60, true);
  tex.setUint32(52, 96, true);
  tex.setUint8(61, 1);
  tex.setUint16(66, 8, true);
  tex.setUint16(68, 8, true);
  tex.setUint16(70, 12, true);
  tex.setUint32(76, 48 | (24 << 11), true);

  const data = new DataView(new ArrayBuffer(52));
  data.setUint32(0, 0x5450004d, true);
  data.setUint16(4, 1, true);
  data.setUint16(8, 36, true);
  data.setUint8(13, 1);
  data.setUint16(18, 8, true);
  data.setUint16(20, 8, true);
  data.setUint16(24, 1, true);
  data.setUint16(30, 32, true);
  data.setUint8(35, 255);
  const clip = materialClip(new Uint8Array(data.buffer));
  const m = new Material();
  clip.tracks[0]?.(m, 0, textureSet(new Uint8Array(tex.buffer)));
  expect(m.uv[1]).toBe(48 | (24 << 16));
});
