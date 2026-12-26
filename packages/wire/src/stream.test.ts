import { expect, test } from "bun:test";
import { Rom } from "@dqix/rom/rom";
import { ArtIndex, ArtReader } from "./art.ts";
import { Writer } from "./bytes.ts";
import { MODEL_CONFIG, MODEL_LIGHTS } from "./commands.ts";
import { PALETTES } from "./ghost.ts";
import { type Picture, REGIONS } from "./picture.ts";
import { Decoder, decodeDrawing, Encoder } from "./stream.ts";

function decode(...numbers: number[]) {
  const out = new Writer();
  for (const n of [1, 0, ...numbers]) out.number(n);
  return new Decoder(new ArtReader(new Rom(() => new Uint8Array(512)))).decode(out.bytes);
}

test("compact drawing changes keep signed limits, repeated commands and fresh backgrounds exact", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const view: Picture = {
    drawing: new Uint32Array(),
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  for (const compact of [true, false]) {
    const encoder = new Encoder(art, undefined, compact);
    const decoder = new Decoder(new ArtReader(rom));
    for (const x of [0, 0x80000000, 0xffffffff, 0x7fffffff, 1, 0]) {
      view.drawing = Uint32Array.of(0x110, x, 0x110, 0x80000000, 0x31c, -x, 0, x);
      encoder.invalidateDrawing();
      const packet = encoder.background(view);
      expect(packet[3]).toBe(compact ? 2 : 1);
      expect(decoder.decode(packet).drawing).toEqual(view.drawing);
    }
  }
});

test("reject unknown, oversized and truncated drawing changes", () => {
  expect(() => decode(0, 3)).toThrow("Unknown drawing format");
  expect(() => decode(0, 2, 0, 0xffffffff)).toThrow("Oversized drawing changes");
  expect(() => decode(0, 2, 0, 2, 1)).toThrow("ends too early");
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
  for (const header of [200, 201, 0xffffffff])
    expect(() => decode(0, 0, header)).toThrow("Too many field actors");
});

test("Ghost uploads stay in their texture or palette area", () => {
  for (const end of [PALETTES, PALETTES + 6 * 0x4000]) {
    const header = [0, 0, 2, 0, 0, end - 4 + 1];
    expect(decode(...header, 1, 0, 4, 0, 0).ghosts[0]?.textures.get(end - 4)).toEqual(new Uint8Array(4));
    expect(() => decode(...header, 2)).toThrow("Invalid Ghost texture span");
    expect(() => decode(...header, 0xffffffff)).toThrow("Invalid Ghost texture span");
  }
});

test("literal pixels cannot enter through a texture, a tile, or a Ghost", () => {
  for (const region of [6, 7, 8, 9, 10, 11]) {
    expect(() => decode(region, 0, 1, 8, 1, 2, 3, 4, 0, 0, 0)).toThrow("Literal art");
  }
  expect(() => decode(0, 0, 2, 0, 0, 1, 1, 8, 1, 2, 3, 4, 0)).toThrow("Literal art");
});

test("only local streams patch aligned commands, including repeated matrices and bit 31", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const view: Picture = {
    drawing: new Uint32Array(),
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  for (const mode of [false, true, "local"] as const) {
    const encoder = new Encoder(art, undefined, mode);
    const decoder = new Decoder(new ArtReader(rom));
    const full = mode ? 2 : 1;
    const send = (format: number) => {
      encoder.invalidateDrawing();
      const packet = encoder.background(view);
      expect(packet[3]).toBe(format);
      const { drawing } = decoder.decode(packet);
      expect(drawing).toEqual(view.drawing);
      return drawing;
    };
    const matrix = [0xc19, ...new Uint32Array(12)];
    view.drawing = Uint32Array.of(...matrix, ...matrix, ...matrix, 0x2034, ...new Uint32Array(32));
    const first = send(full);
    // Two exact matches plus a hash collision which must remain distinct.
    for (const i of [1, 14, 27, 38, 71]) view.drawing[i] = 0x80000000;
    send(mode === "local" ? 4 : full);
    expect(first[1]).toBe(0);
    view.drawing[0] = 0xc17;
    send(full);
    view.drawing = view.drawing.slice(13);
    send(full);
  }
});

test("reject malformed sparse offsets, masks, references, runs and unknown formats", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const sparse = (...record: number[]) => {
    const decoder = new Decoder(new ArtReader(rom));
    const out = new Writer();
    const matrix = [0xc19, ...new Uint32Array(12)];
    const commands = [0x110, 0, ...matrix, ...matrix, 0x2f0, 0x02000000, 4];
    for (const n of [1, 0, 0, 2, 0, commands.length]) out.number(n);
    for (const n of commands) out.number(n * 2);
    out.number(1);
    decoder.decode(out.bytes);
    out.clear();
    for (const n of [2, 0, 0, 4, 0, ...record]) out.number(n);
    return decoder.decode(out.bytes);
  };
  expect(() => decode(0, 4, 0, 0)).toThrow("Missing sparse baseline");
  expect(() => sparse(32)).toThrow("sparse offset");
  expect(() => sparse(2)).toThrow("sparse command");
  expect(() => sparse(29)).toThrow("sparse command");
  expect(() => sparse(1, 2)).toThrow("sparse mask");
  expect(() => sparse(3, 0, 0)).toThrow("sparse matrix");
  expect(() => sparse(16, 0, 13)).toThrow("sparse matrix");
  expect(() => sparse(3, 1, 2, 13, 0, 12)).toThrow("sparse matrix");
  expect(() => sparse(1, 1)).toThrow("ends too early");
  expect(() => decode(0, 2, 0, 1, 1)).toThrow("drawing run");
  expect(() => decode(0, 2, 0, 1, 0x220)).toThrow("Truncated drawing command");
  expect(() => decode(0, 9)).toThrow("Unknown drawing format");
  expect(() => decode(0, 10, 0, 0, 0, 0)).toThrow("Unknown drawing format");
  expect(() => decode(0, 10, 0xffffffff, 2, 0, 0)).toThrow("Unknown drawing format");
  expect(() => decode(0, 10, 0, 2, 0, 2, 0x220, 0)).toThrow("Unknown drawing format");
});

test("message letters scroll without shifting portraits or corrupting later drawing deltas", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const hero = [0x110, 2, 0x15];
  const view: Picture = {
    drawing: new Uint32Array(),
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [], hero: [9, 12] },
    movie: null,
  };
  for (const mode of [false, true, "local"] as const) {
    const encoder = new Encoder(art, undefined, mode);
    const decoder = new Decoder(new ArtReader(rom));
    for (const top of [-8, 1, 10, 23, -5]) {
      const glyph = [0x8f3, -3, -5, -12, 0x10000, 0x120, 0x3333, 18, top];
      view.drawing = Uint32Array.of(...glyph, ...hero, ...glyph, 0x150, 0);
      encoder.invalidateDrawing();
      const { drawing, scene } = decoder.decode(encoder.background(view));
      expect(scene.hero).toEqual([64, 67]);
      expect(drawing.slice(...(scene.hero ?? []))).toEqual(Uint32Array.from(hero));
      expect(drawing.slice(0, 64)).toEqual(drawing.slice(67, 131));
      expect(drawing.slice(131)).toEqual(Uint32Array.of(0x150, 0));
      expect(drawing.slice(2, 5)).toEqual(Uint32Array.of(-3 << 12, -5 << 12, 1012 << 12));
      const rows = Math.max(0, Math.min(16, 5 + top));
      expect(drawing[38]).toBe(rows << 20);
      expect(drawing[40]).toBe((16 - rows) << 24);
      const repeated = decoder.decode(encoder.background(view));
      expect(repeated.scene.hero).toEqual(scene.hero);
      expect(repeated.drawing).toBe(drawing);
    }
    view.drawing = Uint32Array.from(hero);
    view.scene.hero = [0, 3];
    encoder.invalidateDrawing();
    const previous = decoder.decode(encoder.background(view));
    expect(previous.drawing).toEqual(view.drawing);
    expect(previous.scene.hero).toEqual([0, 3]);
    view.scene.hero = [9, 12];
  }
});

test("animated sprite pieces retain palette units, tint and both dimensions beside text", () => {
  const sprite = [0x7f5, 0x100, 0x80, 0x42810021, 0x10002, 7, 45, 0x4321];
  const glyph = [0x8f3, 0, 0, 0, 0, 0, 0, 31, 0];
  const raw = Uint32Array.of(...sprite, ...glyph, ...sprite, 0x150, 0);
  const { drawing } = decodeDrawing(raw);
  expect(drawing.slice(0, 42)).toEqual(drawing.slice(106, 148));
  expect(drawing.slice(148)).toEqual(Uint32Array.of(0x150, 0));
  // biome-ignore format: one transform or vertex per line
  expect(drawing.slice(0, 19)).toEqual(Uint32Array.of(
    0x11, 0x12a, 0x29100020, 0x12b, 16, 0x129, 0x070d80c0,
    0x31c, 129 << 12, 66 << 12, 0, 0x31b, 16 << 12, 32 << 12, 4096,
    0x140, 1, 0x120, 0x4321,
  ));
  expect(drawing[30]).toBe(0x02000100);
  expect(() => decodeDrawing(raw.subarray(0, 7))).toThrow("Invalid drawing command");
  expect(() => decodeDrawing(raw, 3, 7)).toThrow("splits a command");
});

test("window borders resize across sparse updates without moving the following portrait", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const encoder = new Encoder(new ArtIndex(rom), undefined, "local");
  const decoder = new Decoder(new ArtReader(rom));
  const raw = Uint32Array.of(0x16f9, -4096, 0, 252 << 12, 72 * 3166, 0x1234, 0, ...new Uint32Array(16), 0x15);
  const view: Picture = {
    drawing: raw,
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [], hero: [23, 24] },
    movie: null,
  };
  const show = (mask: number, size: number) => {
    raw[6] = mask;
    encoder.invalidateDrawing();
    const { scene, drawing } = decoder.decode(encoder.background(view));
    expect(scene.hero).toEqual([size, size + 1]);
    expect(drawing[size]).toBe(0x15);
    return drawing;
  };
  expect(show(0, 32)[6]).toBe(8192);
  show(0x100, 120);
  raw[21] = 0x100;
  raw[22] = 0x80;
  const left = show(0x180, 177).subarray(109);
  expect(left.slice(2, 4)).toEqual(Uint32Array.of(-8192, -16384));
  expect(left[7]).toBe(32530);
  expect(left[24]).toBe(0x2c000020);
  expect(left[26]).toBe(8);
  expect(left[40]).toBe(0x1234);
  raw[4] = 8 << 12;
  expect(show(0x1ff, 576)[32 + 7 * 68 + 7]).toBe(0);
  expect(() => show(1, 0)).toThrow("Invalid window border");
  expect(() => decodeDrawing(raw.subarray(0, 22))).toThrow("Invalid drawing command");
});

test("only opaque scene fades repeat the quad, even across a sparse opacity change", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const encoder = new Encoder(new ArtIndex(rom), undefined, "local");
  const decoder = new Decoder(new ArtReader(rom));
  const view: Picture = {
    drawing: Uint32Array.of(0x3f6, 0, 0x3210, 30, 0x15),
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [], hero: [4, 5] },
    movie: null,
  };
  const show = (layer: number, alpha: number) => {
    view.drawing[1] = layer;
    view.drawing[3] = alpha;
    encoder.invalidateDrawing();
    const update = decoder.decode(encoder.background(view));
    expect(update.scene.hero).toEqual([update.drawing.length - 1, update.drawing.length]);
    expect(update.drawing.at(-1)).toBe(0x15);
    return update.drawing;
  };
  expect(show(0, 30)).toHaveLength(29);
  const opaque = show(0, 31);
  expect(opaque).toHaveLength(55);
  expect(opaque[3]).toBe(0x3a1f80c0);
  expect(opaque[29]).toBe(0x3a0080c0);
  expect(opaque.slice(4, 28)).toEqual(opaque.slice(30, 54));
  expect(show(1, 31)).toHaveLength(29);
  expect(show(2, 31).slice(5, 9)).toEqual(Uint32Array.of(0x31c, 0, 0, -0x80000));
  expect(() => show(3, 31)).toThrow("Invalid fade");
});

test("reject oversized browser drawings before sending, including sparse fade and border changes", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const view: Picture = {
    drawing: new Uint32Array(2049 * 9),
    lists: new Map(),
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  for (let i = 0; i < view.drawing.length; i += 9) view.drawing[i] = 0x8f3;
  for (const mode of [false, "local"] as const) {
    const encoder = new Encoder(new ArtIndex(rom), undefined, mode);
    expect(() => encoder.background(view)).toThrow("Oversized drawing");
  }
  const encoder = new Encoder(new ArtIndex(rom), undefined, "local");
  view.drawing = new Uint32Array(2500 * 4);
  for (let i = 0; i < view.drawing.length; i += 4) view.drawing.set([0x3f6, 0, 0, 30], i);
  encoder.background(view);
  encoder.invalidateDrawing();
  for (let i = 3; i < view.drawing.length; i += 4) view.drawing[i] = 31;
  expect(() => encoder.background(view)).toThrow("Oversized drawing");

  // 2047 message textures leave room for two translucent fades but only until one turns opaque.
  view.drawing = new Uint32Array(2047 * 3 + 8);
  for (let i = 0; i < 2047 * 3; i += 3) view.drawing[i] = 0x2fb;
  view.drawing.set([0x3f6, 0, 0, 30, 0x3f6, 0, 0, 30], 2047 * 3);
  encoder.invalidateDrawing();
  encoder.background(view);
  encoder.invalidateDrawing();
  view.drawing[view.drawing.length - 1] = 31;
  expect(() => encoder.background(view)).toThrow("Oversized drawing");

  view.drawing = new Uint32Array(228 * 23);
  for (let i = 0; i < view.drawing.length; i += 23) view.drawing[i] = 0x16f9;
  encoder.invalidateDrawing();
  encoder.background(view);
  encoder.invalidateDrawing();
  for (let i = 6; i < view.drawing.length; i += 23) view.drawing[i] = 0x1ff;
  expect(() => encoder.background(view)).toThrow("Oversized drawing");
});

test("material pivots and matrix formats survive sparse changes inside a Hero and a Ghost", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  // A 4x2 texture shifted a quarter across and an eighth down. A quarter
  // turn reverses direction between the centre and lower-left conventions.
  // biome-ignore format: header, material size, scale, rotation and offset
  const transform = (type: number, load: number) => [
    0x9f8, (type << 4) | load, 0x20004, 4096, 4096, 4096, 4096, type === 1 ? 4096 << 16 : 4096, 1024, 512,
  ];
  // biome-ignore format: one matrix per row
  const matrices = [
    [0, -2048, 0, 0, 8192, 0, 0, 0, 0, 0, 0, 0, -65536, 147456, 0, 4096],
    [4096, 0, 0, 0, 4096, 0, 0, 0, 0, -65536, -16384, 0],
    [0, 2048, 0, 0, -8192, 0, 0, 0, 0, 0, 0, 0, 180224, -131072, 0, 4096],
    [0, 2048, 0, 0, -8192, 0, 0, 0, 0, 0, 0, 0, 229376, 98304, 0, 4096],
  ];
  const camera = [
    MODEL_CONFIG,
    ...new Uint32Array(16),
    0xc17,
    ...new Uint32Array(12),
    MODEL_LIGHTS,
    ...new Uint32Array(12),
    0xc19,
    ...new Uint32Array(12),
    0x31b,
    0,
    0,
    0,
    0x12a,
    0,
  ];
  const setup = decodeDrawing(Uint32Array.from(camera)).drawing;
  const memory = REGIONS.map(([, size]) => new Uint8Array(size));
  for (const mode of [false, true, "local"] as const) {
    const encoder = new Encoder(art, undefined, mode);
    const decoder = new Decoder(new ArtReader(rom));
    for (const [type, matrix] of matrices.entries()) {
      const drawing = Uint32Array.of(...camera, ...transform(type, 8), ...transform(type, 0));
      const scene: Picture["scene"] = { map: "", place: 1, overlays: [], hero: [0, drawing.length] };
      const model = {
        drawing,
        lists: new Map<number, Uint8Array>(),
        textures: new Map<number, Uint8Array>(),
      };
      encoder.invalidateDrawing();
      const packet = encoder.encode(
        { ...model, scene, movie: null, memory, frame: 0, drawingNumber: -2 },
        [],
        0,
        [model],
      );
      if (mode === "local" && type) expect(packet[3]).toBe(4);
      const frame = decoder.decode(packet);
      const op = type === 1 ? 0xc17 : 0x1016;
      // biome-ignore format: load, then multiply
      const expected = Uint32Array.of(...setup,
        0x110, 3, op, ...matrix, 0x110, 2,
        0x110, 3, op + 2, ...matrix, 0x110, 2,
      );
      expect(frame.scene.hero).toEqual([0, expected.length]);
      expect(frame.drawing).toEqual(expected);
      expect(frame.ghosts[0]?.drawing).toEqual(expected);
      expect(decodeDrawing(expected).drawing).toBe(expected);
    }
  }
  expect(() => decodeDrawing(Uint32Array.from(transform(4, 8)))).toThrow("Invalid texture transform");
  expect(() => decodeDrawing(Uint32Array.from(transform(0, 8).slice(0, -1)))).toThrow(
    "Invalid drawing command",
  );
});

test("texture scale rounds down before wrapping even beyond double precision", () => {
  const max = 0x7fffffff;
  const raw = Uint32Array.of(0x9f8, 0x1e, 0x20004, max, 4096, -max, 4096, 4096 << 16, 0, 0);
  // -(2^31 - 1)^2 is one below a multiple of 4096.
  expect(decodeDrawing(raw).drawing[3]).toBe(0xfffff);
});

test("NPC pieces mirror inside the whole frame and preserve the next operation", () => {
  for (const [flip, x, y, first, opposite] of [
    [0, 3, 5, 0x1000000, 0x80],
    [2, 13, 5, 0x1000080, 0],
    [4, 3, -1, 0, 0x1000080],
    [6, 13, -1, 0x80, 0x1000000],
  ] as const) {
    const raw = Uint32Array.of(0x7fd, 17, 18, 19, (flip << 16) | 31, 0x50003, 0x100008, 0x140018, 0x150, 1);
    const { drawing } = decodeDrawing(raw);
    expect([...drawing.slice(0, 11)]).toEqual([
      0x11,
      0x12a,
      17,
      0x12b,
      18,
      0x129,
      19,
      0x31c,
      x << 12,
      (y << 12) >>> 0,
      0,
    ]);
    expect(drawing[18]).toBe(31);
    expect(drawing[20]).toBe(first);
    expect(drawing[28]).toBe(opposite);
    expect([...drawing.slice(35)]).toEqual([0x41, 0x112, 1, 0x150, 1]);
    expect(() => decodeDrawing(raw.subarray(0, 7))).toThrow("Invalid drawing command");
  }
});
