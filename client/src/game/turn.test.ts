import { expect, test } from "bun:test";
import { Rom } from "@dqix/rom/rom";
import { ArtReader } from "@dqix/wire/art";
import type { Update } from "@dqix/wire/stream";
import { FieldTurn } from "./turn.ts";

const art = new ArtReader(new Rom(() => new Uint8Array(512)));
const identity = [4096, 0, 0, 0, 4096, 0, 0, 0, 4096];
const right = [0, 0, -4096, 0, 4096, 0, 4096, 0, 0];

function field(facing = identity): Update {
  const feet = [2000, 100, -500];
  const root = [0xc19, ...facing, ...feet];
  const camera = [0xc17, ...identity, 0, 0, 0];
  const body = [
    0x110,
    0,
    0x1016,
    ...new Array<number>(16).fill(0),
    0x110,
    2,
    ...camera,
    ...new Array<number>(12).fill(0x132).flatMap((op) => [op, 0]),
    ...root,
    ...camera,
    ...root,
    0xc17,
    ...identity,
    3000,
    100,
    -500,
  ];
  return {
    frame: 1,
    input: 0,
    drawing: Uint32Array.of(17, ...body, 21),
    heroModel: Uint32Array.from(body),
    lists: new Map(),
    scene: { place: 1, map: "", overlays: [], hero: [1, 1 + body.length] },
    ghosts: [],
    guests: [],
    memory: [],
    sound: [],
    movie: null,
  };
}

test("turns body and gear at the feet before computing the bones while the server catches up", () => {
  const turn = new FieldTurn(art);
  const idle = field();
  const original = idle.drawing.slice();
  turn.show(idle, 0);
  const first = turn.input(16, 1, 10);
  expect(first?.drawing[60]).toBe(Math.round(Math.cos(Math.PI / 8) * 4096));
  expect(turn.input(0, 2, 65)).toBeUndefined();
  const preview = turn.show({ ...idle, input: 2 }, 130);
  if (!preview) throw Error("The input receipt precedes the server's turn");
  const words = new Int32Array(preview.drawing.buffer);
  expect([...words.subarray(60, 69)]).toEqual(right);
  expect([...words.subarray(86, 95)]).toEqual(right);
  expect([...words.subarray(69, 72)]).toEqual([2000, 100, -500]);
  expect([...words.subarray(-4)]).toEqual([3000, 100, -500, 21]);
  expect(preview.drawing.subarray(0, 60)).toEqual(original.subarray(0, 60));
  expect(idle.drawing).toEqual(original);
  expect(turn.show({ ...field(right), frame: 7, input: 2 }, 220)).toBeUndefined();
  expect(turn.show(idle, 240)).toBeUndefined();
});

test("rapid reversals start from the displayed pose and expire on disagreement", () => {
  const turn = new FieldTurn(art);
  const idle = field();
  turn.show(idle, 0);
  turn.input(16, 1, 0);
  turn.show(idle, 150);
  const reverse = turn.input(32, 2, 160);
  expect((reverse?.drawing[60] ?? 0) | 0).toBeLessThan(0);
  expect(turn.show({ ...field(right), input: 1 }, 270)).toBeDefined();
  expect(turn.show({ ...field(right), input: 2 }, 770)).toBeUndefined();
});

test("pure movement only, dropping the preview on menus, transitions and unfamiliar models", () => {
  const turn = new FieldTurn(art);
  const idle = field();
  turn.show(idle, 0);
  for (const buttons of [0, 128, 48, 192, 16 | 1, 32 | 1024])
    expect(turn.input(buttons, 1, 0)).toBeUndefined();
  const unknown = field();
  unknown.drawing[59] = 0;
  for (const next of [
    unknown,
    { ...idle, frame: 0 },
    { ...idle, scene: { ...idle.scene, overlays: [2] } },
    { ...idle, scene: { ...idle.scene, place: 2 } },
    { ...idle, scene: { place: 1, map: "", overlays: [] } },
  ]) {
    turn.show(idle, 0);
    expect(turn.input(16 | 64, 1, 0)).toBeDefined();
    expect(turn.show(next, 30)).toBeUndefined();
    expect(turn.show(idle, 40)).toBeUndefined();
  }
});

test("an early receipt on a reversal does not uncover the older turn", () => {
  const turn = new FieldTurn(art);
  const idle = field();
  turn.show(idle, 0);
  turn.input(16, 1, 0);
  turn.input(128, 2, 20);
  // Acknowledged, but the delayed picture still shows the initial pose.
  expect(turn.show({ ...idle, frame: 5, input: 2 }, 110)).toBeUndefined();
  const delayed = turn.show({ ...field(right), frame: 7, input: 2 }, 140);
  expect(delayed?.drawing[60]).toBe(4096);
  expect(turn.show({ ...idle, frame: 11, input: 2 }, 220)).toBeUndefined();
  expect(turn.show({ ...field(right), frame: 13, input: 2 }, 250)).toBeUndefined();
});

test("the server chooses the arc on ambiguous half turns", () => {
  const turn = new FieldTurn(art);
  const north = field([-4096, 0, 0, 0, 4096, 0, 0, 0, -4096]);
  turn.show(north, 0);
  expect(turn.input(128, 1, 1)).toBeUndefined();
  expect(turn.show(north, 90)).toBeUndefined();
  turn.show(field(), 100);
  expect(turn.input(64, 2, 101)).toBeUndefined();
});

test("camera changes, tilted poses and a rejected turn restore the actual drawing", () => {
  const turn = new FieldTurn(art);
  const idle = field();
  for (const index of [29, 61]) {
    turn.show(idle, 0);
    expect(turn.input(16, 1, 1)).toBeDefined();
    const changed = field();
    changed.drawing[index] = 100;
    expect(turn.show(changed, 20)).toBeUndefined();
    expect(turn.show(idle, 40)).toBeUndefined();
  }
  expect(turn.input(16, 2, 50)).toBeDefined();
  expect(turn.show({ ...idle, frame: 3, input: 2 }, 100)).toBeDefined();
  expect(turn.show({ ...idle, frame: 7, input: 2 }, 170)).toBeDefined();
  expect(turn.show({ ...idle, frame: 8, input: 2 }, 190)).toBeUndefined();
  expect(turn.show(idle, 200)).toBeUndefined();
});
