import { expect, test } from "bun:test";
import { Rom } from "@dqix/rom/rom";
import { ArtIndex, ArtReader } from "./art.ts";
import { Writer } from "./bytes.ts";
import { validateDrawing } from "./commands.ts";
import { PALETTES } from "./ghost.ts";
import { type Picture, REGIONS } from "./picture.ts";
import { Decoder, Encoder } from "./stream.ts";

function decode(...numbers: number[]) {
  const out = new Writer();
  for (const n of [1, 0, ...numbers]) out.number(n);
  return new Decoder(new ArtReader(new Rom(() => new Uint8Array(512)))).decode(out.bytes);
}

test("drawing deltas keep signed limits, repeated commands and fresh backgrounds exact", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const view: Picture = {
    drawing: new Uint32Array(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  const encoder = new Encoder(art);
  const decoder = new Decoder(new ArtReader(rom));
  for (const x of [0, 0x80000000, 0xffffffff, 0x7fffffff, 1, 0]) {
    view.drawing = Uint32Array.of(0x110, x, 0x110, 0x80000000, 0x31c, -x, 0, x);
    encoder.invalidateDrawing();
    const packet = encoder.background(view);
    expect(decoder.decode(packet).drawing).toEqual(view.drawing);
  }
});

test("reject oversized, truncated and invalid drawing changes", () => {
  expect(() => decode(0, 0xffffffff, 0)).toThrow("Oversized drawing changes");
  expect(() => decode(0, 3, 1)).toThrow("ends too early");
  expect(() => decode(0, 2, 1)).toThrow("drawing run");
  expect(() => decode(0, 2, 0x220)).toThrow("Truncated drawing command");
});

test("validate region spans before expanding a fill", () => {
  const last = [6, 511, 1, 0, 4, 77];
  expect(decode(...last, 0, 0, 0).memory).toEqual([
    { address: 0x050007fc, data: Uint8Array.of(77, 77, 77, 77) },
  ]);
  for (const [offset, words] of [
    [0, 1024],
    [511, 2],
    [512, 1],
    [0, 0],
    [0xffffffff, 1],
    [0, 0xffffffff],
  ] as const)
    expect(() => decode(6, offset, words, 0, 4096, 1, 0, 0, 0)).toThrow("Invalid display span");
  expect(() => decode(...last, ...last, 0, 0, 0)).toThrow("Invalid display span");
  expect(() => decode(13, 0, 1)).toThrow("Invalid display region");
});

test("oversized crowds fail before decoding actors", () => {
  for (const header of [100, 101, 0xffffffff])
    expect(() => decode(0, 0, header)).toThrow("Too many field actors");
});

test("Ghost uploads stay in their texture or palette area", () => {
  for (const end of [PALETTES, PALETTES + 6 * 0x4000]) {
    const header = [0, 0, 1, 0, end - 4 + 1];
    expect(decode(...header, 4, 6, 0, 4, 0, 0).ghosts[0]?.textures[0]?.bytes).toEqual(new Uint8Array(4));
    expect(() => decode(...header, 8)).toThrow("Invalid texture span");
    expect(() => decode(...header, 0xffffffff)).toThrow("Invalid texture span");
  }
});

test("misaligned texture slices fail in the decoder before rendering", () => {
  const read = (start: number, length: number, offset: number, size: number) =>
    decode(0, 0, 1, 0, PALETTES + start + 1, length, 7, offset, size, 0, size, 0, 0);
  expect(read(2, 4, 2, 8).ghosts[0]?.textures[0]?.offset).toBe(2);
  expect(() => read(1, 4, 0, 8)).toThrow("Invalid texture range");
  expect(() => read(0, 3, 0, 8)).toThrow("Invalid texture range");
  expect(() => read(0, 4, 1, 8)).toThrow("Invalid texture range");
  expect(() => read(0, 4, 0, 7)).toThrow("Invalid texture range");
});

test("literal pixels cannot enter through a texture, a tile, or a Ghost", () => {
  for (const region of [6, 7, 8, 9, 10, 11]) {
    expect(() => decode(region, 0, 1, 8, 1, 2, 3, 4, 0, 0, 0)).toThrow("Literal art");
  }
  expect(() => decode(0, 0, 1, 0, 1, 4, 10, 8, 1, 2, 3, 4, 0)).toThrow("Literal art");
});

test("deltas preserve repeated matrices, bit 31 and earlier pictures", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const view: Picture = {
    drawing: new Uint32Array(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  const encoder = new Encoder(art);
  const decoder = new Decoder(new ArtReader(rom));
  const send = () => {
    encoder.invalidateDrawing();
    const packet = encoder.background(view);
    const { drawing } = decoder.decode(packet);
    expect(drawing).toEqual(view.drawing);
    return drawing;
  };
  const matrix = [0xc19, ...new Uint32Array(12)];
  view.drawing = Uint32Array.of(...matrix, ...matrix, ...matrix, 0x25f4, ...new Uint32Array(37));
  const first = send();
  for (const i of [1, 14, 27, 38, 71]) view.drawing[i] = 0x80000000;
  send();
  expect(first[1]).toBe(0);
  view.drawing[0] = 0xc17;
  send();
  view.drawing = view.drawing.slice(13);
  send();
  // A new empty drawing is different from retaining the previous drawing.
  view.drawing = new Uint32Array();
  const empty = send();
  expect(decoder.decode(encoder.background(view)).drawing).toBe(empty);
});

test("the scene accepts complete entries only", () => {
  for (const header of [0x2f0, 0x7fa, 0x9f8, 0x120, 0x129, 0x12a, 0x223, 0x140, 0x41, 0xfe, 0xf7]) {
    const raw = new Uint32Array((header >>> 8) + 1);
    raw[0] = header;
    expect(() => validateDrawing(raw)).toThrow("Invalid drawing command");
  }
  expect(() => validateDrawing(Uint32Array.of(0x7f5, 0))).toThrow("Invalid drawing command");
  expect(() => validateDrawing(Uint32Array.of(0x3f6, 3, 0, 31))).toThrow("Invalid fade");
  expect(() => validateDrawing(new Uint32Array(0x20001))).toThrow("Oversized drawing");
});

test("an unknown tile holds only that tile through repeated frames and catches up when named", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const memory = REGIONS.map(([, size]) => new Uint8Array(size));
  const picture: Picture = {
    memory,
    drawing: new Uint32Array(),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  const address = 0x06000000;
  const tiles = memory[REGIONS.findIndex(([start]) => start === address)];
  if (!tiles) throw Error("No background");
  let missed = 0;
  const encoder = new Encoder(new ArtIndex(rom), () => missed++);
  const decoder = new Decoder(new ArtReader(rom));
  const shown = new Uint8Array(96);
  const draw = () => {
    for (const change of decoder.decode(encoder.background(picture)).memory)
      shown.set(change.data, change.address - address);
  };
  tiles.fill(1, 0, 96);
  draw();
  tiles[35] = 77;
  for (let i = 2; i < 7; i++) {
    tiles.fill(i, 0, 32);
    tiles.fill(i + 1, 64, 96);
    draw();
    expect([shown[0], shown[35], shown[64]]).toEqual([i, 1, i + 1]);
  }
  expect(missed).toBe(5);
  tiles.fill(9, 32, 64);
  draw();
  expect(shown).toEqual(tiles.slice(0, 96));
  expect(missed).toBe(5);
});
