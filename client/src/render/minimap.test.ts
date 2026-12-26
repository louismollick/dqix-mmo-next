import { expect, test } from "bun:test";
import { FlatChip, WIDTH } from "./flat.ts";
import { Memory } from "./memory.ts";
import { DIAMETER, FieldMap, PLATE_HEIGHT } from "./minimap.ts";

function field() {
  const memory = new Memory();
  const chip = new FlatChip(memory, memory.second);
  chip.picture.isMap = true;
  memory.write(0x04000304, Uint8Array.of(0, 2));
  memory.second.registers.words[0] = 0x11310;
  const dot = memory.spriteLists.halves.subarray((memory.second.half + 88 * 8) >> 1);
  dot.set([0, 0, 0x4140]);
  const map = new FieldMap();
  const read = () => {
    chip.picture.version++;
    return map.read(chip, memory);
  };
  return { chip, dot, read, memory, map };
}

test("the crop follows the hero's centre, without sprite ink or wrapping at the map edge", () => {
  const { chip, dot, read } = field();
  chip.mapLayer.fill(0xffff);
  chip.mapLayer[4 * WIDTH + 4] = 0x801f;
  chip.picture.front.fill(0x3f3f3f);
  const centre = ((DIAMETER + 1) * DIAMETER) / 2;
  const first = read();
  expect(first?.terrain[centre]).toBe(0xff0000ff);
  expect(first?.terrain[centre - 5]).toBe(0);
  expect(first?.terrain[centre - 5 * DIAMETER]).toBe(0);
  dot[1] = 1;
  const moved = read();
  expect(moved).not.toBe(first);
  expect(moved?.terrain[centre - 1]).toBe(0xff0000ff);
  expect(moved?.terrain[centre]).toBe(0xffffffff);
  dot[2] = 0x815e;
  expect(read()).toBeNull();
});

test("only changes to the terrain or nameplate update the HUD", () => {
  const { chip, read } = field();
  const { front } = chip.picture;
  front.fill(0x0c2434, WIDTH + 197, WIDTH + 255);
  const first = read();
  expect(first?.plate?.length).toBe(60 * PLATE_HEIGHT);
  expect(first?.plate?.[61]).toBe(0xff3092d3);
  front[100 * WIDTH] = 1;
  expect(read()).toBe(first);
  front[8 * WIDTH + 220] = 1;
  expect(read()).not.toBe(first);
  front.fill(0);
  expect(read()?.plate).toBeNull();
  chip.picture.fade = -16;
  expect(read()).toBeNull();
});

test("a covered marker can move or disappear without changing the displayed layer", () => {
  const { chip, dot, read, memory, map } = field();
  chip.mapLayer[4 * WIDTH + 4] = 0x801f;
  const first = read();
  dot[1] = 1;
  const moved = map.read(chip, memory);
  expect(moved).not.toBe(first);
  expect(moved).toEqual(new FieldMap().read(chip, memory));
  dot[2] = 0;
  expect(map.read(chip, memory)).toBeNull();
  dot[2] = 0x4140;
  expect(map.read(chip, memory)).toEqual(new FieldMap().read(chip, memory));
});

test("each visitor sees their own terrain and the other Heroes, without companions", () => {
  const { chip, memory, dot, map } = field();
  dot.set([0, 3, 0x7140], 4);
  dot.set([2, 10, 0x5140], 16);
  dot.set([4, 20, 0x6140], 20);
  dot.set([0x200, 30, 0x7140], 24);
  chip.mapLayer[6 * WIDTH + 14] = 0x801f;
  const centre = (DIAMETER * DIAMETER + DIAMETER) / 2;
  const guest = map.read(chip, memory, 1);
  expect(guest?.terrain[centre]).toBe(0xff0000ff);
  expect(guest?.others).toEqual([
    { x: -10, y: -2 },
    { x: 10, y: 2 },
  ]);
  dot[21] = 25;
  expect(map.read(chip, memory, 1)?.others[1]).toEqual({ x: 15, y: 2 });
  expect(map.read(chip, memory, 0)?.others[0]).toEqual({ x: 10, y: 2 });
  expect(map.read(chip, memory, 3)).toBeNull();
});

test("a fallen visitor keeps their map and remains visible to the host", () => {
  const { chip, memory, dot, map } = field();
  dot.set([2, 0x400a, 0x6141], 16);
  expect(map.read(chip, memory, 1)?.others).toEqual([{ x: -10, y: -2 }]);
  expect(map.read(chip, memory)?.others).toEqual([{ x: 10, y: 2 }]);
  dot[16] = 0x202;
  expect(map.read(chip, memory, 1)).toBeNull();
  expect(map.read(chip, memory)?.others).toEqual([]);
});
