import { expect, test } from "bun:test";
import { MODEL, readModel } from "../model.ts";
import { MODEL_BOUNDS } from "../picture.ts";
import { ModelPlayer } from "./player.ts";
import { ReferencePlayer } from "./reference.ts";

// A single translated joint, one material and one mesh. Synthetic offsets
// leave out the optional dictionary names, which this draw never looks up.
function shape() {
  const data = new Uint8Array(200),
    d = new DataView(data.buffer);
  const w = (p: number, x: number) => d.setUint32(p, x, true);
  function offset(dict: number, x: number) {
    data[dict + 1] = 1;
    d.setUint16(dict + 6, 8, true);
    d.setUint16(dict + 8, 4, true);
    w(dict + 12, x);
  }
  w(0, 200);
  w(4, 84);
  w(8, 100);
  w(12, 164);
  data[22] = 3;
  w(28, 4096);
  w(32, 4096);
  offset(64, 16);
  data[80] = 7;
  data.set([0x26, 0, 0, 0, 3, 2, 0, 1, 4, 0, 5, 0, 1], 84);
  offset(104, 20);
  w(140, 0x1234);
  offset(164, 16);
  w(188, 16);
  w(192, 4);
  return data;
}

function clip(x: number, y: number) {
  return new Uint8Array(
    Uint32Array.of(0x4341004a, 0x10003, 3, 44, 44, 24, 0x270, 0x40020000, 44, 0, 0, x, y).buffer,
  );
}
function command(tracks = Uint16Array.of(256)) {
  const defaults = [0x123, 0x456, 0x1f0080];
  const packed = new Uint32Array(Math.ceil(tracks.length / 2));
  new Uint16Array(packed.buffer).set(tracks);
  const layers = [2, 4096, 1024, 0, tracks.length, ...packed, 3, 4096, 3072, 0, 1, 256];
  const fields = [1, 0, 0, ...defaults, -1, 0, 0, 0, 4096, 0, 0, 0, 1, 2, ...layers, 1, ...defaults, 0];
  return readModel(Uint32Array.of(MODEL | (fields.length << 8), ...fields));
}

test("a full byte of track entries leaves the next clip aligned", () => {
  const tracks = Uint16Array.from({ length: 255 }, (_, i) => 256 + i);
  const [first, second] = command(tracks).joints.clips;
  expect(first?.tracks).toEqual(tracks);
  expect(second?.tracks).toEqual(Uint16Array.of(256));
});

test("compressed keys and both layer weights affect the exact draw and the stored slot", () => {
  const resources = [undefined, shape(), clip(12, 20), clip(-8, 12)];
  const player = new ReferencePlayer((h) => resources[h]);
  const expected = Uint32Array.of(
    0x31c,
    5,
    0,
    0,
    0x113,
    3,
    0x130,
    0x123,
    0x131,
    0x456,
    0x129,
    0x1f0080,
    0x12a,
    0x1234,
    0x12b,
    0,
    0x2f0,
    197,
    4,
  );
  const r = command();
  expect(player.words(r)).toEqual(expected);
  player.command(Uint32Array.of(0x15), 0);
  player.command(Uint32Array.of(0x114, 3), 0);
  let count = 0;
  player.draw(r, (mesh, matrices, material) => {
    count++;
    expect(mesh.data.length).toBe(4);
    expect(matrices.current.position[9]).toBe(10);
    expect(matrices.slots[3]?.position[9]).toBe(10);
    expect(material.texture).toBe(0x1234);
  });
  expect(count).toBe(1);
  const [a, b] = r.joints.clips;
  if (!a || !b) throw Error("Missing clips");
  a.time = 0;
  expect(player.words(r)).not.toEqual(expected);
  a.time = 4096;
  a.weight = b.weight = 2048;
  expect(player.words(r)).not.toEqual(expected);
  resources[2] = clip(0, 0);
  expect(player.words(r)[1]).toBe(1);
});

test("a camera target stores its joint but emits neither materials nor meshes", () => {
  const resources = [undefined, shape(), clip(12, 20), clip(-8, 12)];
  const player = new ReferencePlayer((h) => resources[h]);
  const r = command();
  r.flags = 4;
  expect(player.words(r)).toEqual(Uint32Array.of(0x31c, 5, 0, 0, 0x113, 3));
  r.flags = 12;
  expect(player.words(r)).toEqual(Uint32Array.of(0x114, 3));
  r.flags = 2;
  expect(player.words(r)).toHaveLength(0);
});

test("an intervening bounds test preserves stack depth and overwrites the next slot", () => {
  const player = new ModelPlayer(() => undefined);
  player.command(Uint32Array.of(0x11), 0);
  player.command(Uint32Array.of(0x31c, 4096, 0, 0), 0);
  player.command(Uint32Array.of(MODEL_BOUNDS), 0);
  expect(player.matrices.level).toBe(1);
  player.command(Uint32Array.of(0x112, 1), 0);
  expect(player.matrices.current.position[9]).toBe(0);
  player.command(Uint32Array.of(0x114, 1), 0);
  expect(player.matrices.current.position[9]).toBe(4096);
});

test("a free billboard rounds depth first and skips near-zero camera Z", () => {
  const data = new Uint8Array(240);
  data.set(shape());
  data.set([7, 0, 1], 84);
  const d = new DataView(data.buffer);
  d.setUint16(74, 136, true);
  d.setUint32(76, 160, true);
  data.set(new TextEncoder().encode("zure"), 208);
  data[224] = 6;
  d.setInt32(236, 108544, true);
  const player = new ModelPlayer(() => data);
  const r = command();
  r.joints.clips = [];
  r.hook = 7;
  for (const [z, x] of [
    [-122880, 4593],
    [-3, 39406],
    [3, 39406],
  ] as const) {
    player.matrices.current.position.set([4096, 0, 0, 0, 4096, 0, 0, 0, 4095, 39406, 0, z]);
    player.draw(r);
    expect(player.matrices.current.position[9]).toBe(x);
  }
});

test("an upright billboard can use depth when its up axis collapses", () => {
  const data = shape();
  data.set([8, 0, 1], 84);
  const player = new ModelPlayer(() => data);
  const r = command();
  r.joints.clips = [];
  player.matrices.current.position[4] = 0;
  player.draw(r);
  expect(player.matrices.current.normal[4]).toBe(4096);
  expect(player.matrices.current.normal[8]).toBe(4096);
});
