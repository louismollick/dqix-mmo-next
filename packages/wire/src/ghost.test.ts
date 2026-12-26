import { expect, test } from "bun:test";
import { Rom } from "@dqix/rom/rom";
import { ArtIndex, ArtReader } from "./art.ts";
import { PALETTES } from "./ghost.ts";
import { type Picture, REGIONS } from "./picture.ts";
import { Decoder, Encoder, type DisplayGhost as Ghost, type ModelDeltas } from "./stream.ts";

function solid(start: number, size: number, colour: number) {
  return {
    start,
    end: start + size,
    offset: 0,
    size,
    name: btoa(String.fromCharCode(0, size, colour)),
    bytes: new Uint8Array(size).fill(colour),
    glyphs: [],
  };
}

test("Ghost deltas keep queued frames intact as Heroes move, swap slots and leave", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const encode = new Encoder(new ArtIndex(rom));
  const decode = new Decoder(new ArtReader(rom));
  const view: Picture & { frame: 0; drawingNumber: -2 } = {
    frame: 0,
    drawingNumber: -2,
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    drawing: new Uint32Array(),
    lists: new Map<number, Uint8Array>(),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  const show = (ghosts: Ghost[]) => decode.decode(encode.encode(view, [], 0, ghosts));
  const hero = (pose: number, colour: number): Ghost => ({
    drawing: Uint32Array.of(0x110, pose),
    lists: new Map(),
    models: new Map(),
    textures: [solid(0, 32, 1), solid(PALETTES, 32, colour)],
  });
  const a = hero(10, 1);
  const b = hero(20, 2);
  const first = show([a, b]);
  const next = show([hero(11, 1), b]);
  expect(next.drawing).toBe(first.drawing);
  expect(next.ghosts[0]?.drawing).toEqual(hero(11, 1).drawing);
  expect(next.ghosts[0]?.textures).toBe(first.ghosts[0]?.textures);
  expect(next.ghosts[1]).toBe(first.ghosts[1]);
  expect(show([b, a]).ghosts).toEqual([b, a]);
  const bare = { ...b, textures: [solid(0, 16, 0)] };
  expect(show([bare]).ghosts).toEqual([bare]);
  expect(show([]).ghosts).toEqual([]);
  expect(show([a]).ghosts).toEqual([a]);
  expect(first.ghosts).toEqual([a, b]);
});

test("Shared pose deltas respect each viewer’s last received picture", () => {
  const rom = new Rom(() => new Uint8Array(512));
  const art = new ArtIndex(rom);
  const view: Picture & { frame: 0; drawingNumber: -2 } = {
    frame: 0,
    drawingNumber: -2,
    memory: REGIONS.map(([, size]) => new Uint8Array(size)),
    drawing: new Uint32Array(),
    lists: new Map<number, Uint8Array>(),
    scene: { place: 1, map: "", overlays: [] },
    movie: null,
  };
  const model = (pose: number): Ghost => ({
    drawing: Uint32Array.of(0x110, pose),
    lists: new Map(),
    models: new Map(),
    textures: [solid(PALETTES, 32, pose)],
  });
  const viewer = () => {
    const encoder = new Encoder(art);
    const decoder = new Decoder(new ArtReader(rom));
    return (ghosts: Ghost[], shared: ModelDeltas) =>
      decoder.decode(encoder.encode(view, [], 0, ghosts, shared)).ghosts;
  };
  const a = viewer(),
    b = viewer(),
    slow = viewer(),
    joined = viewer();
  const first = model(1),
    next = model(2),
    last = model(3);
  for (const send of [a, b, slow]) send([first], new Map());
  const second = new Map();
  expect(a([next], second)).toEqual([next]);
  expect(b([next], second)).toEqual([next]);
  expect(second.get(next)?.size).toBe(1);
  const third = new Map();
  for (const send of [a, b, slow, joined]) expect(send([last], third)).toEqual([last]);
  expect(third.get(last)?.size).toBe(3);
  expect(a([], new Map())).toEqual([]);
  expect(a([first], new Map())).toEqual([first]);

  const repeated: ModelDeltas = new Map();
  expect(a([first], repeated)).toEqual([first]);
  expect(repeated.size).toBe(0);

  const crowd = Array.from({ length: 99 }, (_, i) => model(i + 1));
  const send = viewer();
  for (const count of [63, 64, 99, 64, 1, 0]) {
    const visible = crowd.slice(crowd.length - count);
    expect(send(visible, new Map())).toEqual(visible);
  }
  expect(() => send([...crowd, last], new Map())).toThrow("Too many field actors");
});
