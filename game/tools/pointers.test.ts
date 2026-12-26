import { expect, test } from "bun:test";
import { clearedPointer } from "./pointers.ts";
import type { ObjectSymbols } from "./wasmobj.ts";

test("a retired callback is cleared only in its reviewed slot and overlay", () => {
  const build = { compiled: new Map(), symbols: new Map(), usedData: new Set<string>() };
  const slot = { module: "ov031", from: 0x0224b07c, to: 0x0221e459, isCall: false };
  const check = (p: typeof slot) => clearedPointer("ov031", p, "func_ov031_0221e458", build);
  expect(check(slot)).toBeDefined();
  expect(check({ ...slot, from: slot.from + 4 })).toBeUndefined();
  expect(check({ ...slot, to: slot.to + 4 })).toBeUndefined();
  expect(check({ ...slot, module: "ov030" })).toBeUndefined();
});

test("clearing a private table requires the Clang table and callback and no import of the original", () => {
  const local = { local: true, defined: true, weak: false };
  const target = { ...local, name: "_ZL12SetBG0Offsetii", sig: "ii:", isCalled: false, isPointedAt: true };
  const obj: ObjectSymbols = {
    funcs: [target],
    data: [{ ...local, name: "_ZZL19GetOffsetSetterProciiE15setOffsetLookup", size: 32 }],
    ctors: [],
  };
  const slot = { module: "main", from: 100, to: 200, isCall: false };
  const table = "setOffsetLookup$838";
  const build = {
    compiled: new Map([["src/Graphics/BGLayer.cpp", obj]]),
    symbols: new Map([[table, slot.from]]),
    usedData: new Set<string>(),
  };
  const check = () => clearedPointer("main", slot, "_Z12SetBG0Offsetii", build);
  expect(check()).toBeDefined();
  build.usedData.add(table);
  expect(check()).toBeUndefined();
  build.usedData.clear();
  target.isPointedAt = false;
  expect(check()).toBeUndefined();
  target.isPointedAt = true;
  obj.data = [];
  expect(check()).toBeUndefined();
});

test("direct drawing calls retire only their unused dispatch slots", () => {
  for (const [table, from, to] of [
    ["s_materialBindProcs", 0x020f1d18, 0x020b45e0],
    ["s_meshDrawProcs", 0x020f1d28, 0x020b4b18],
    ["g_nitro3DSubmitBoneMatrixProcs", 0x020f1ce0, 0x020b99b0],
    ["g_nitro3DSubmitBoneMatrixProcs", 0x020f1ce4, 0x020b9a6c],
    ["g_nitro3DSubmitBoneMatrixProcs", 0x020f1ce8, 0x020ba264],
    ["matrixCompositionProcs$756", 0x020f1e88, 0x020b9c80],
    ["matrixCompositionProcs$1072", 0x020f1eb4, 0x020ba9e8],
    ["matrixCompositionProcs$1261", 0x020f1ee4, 0x020bb278],
  ] as const) {
    const build = { compiled: new Map(), symbols: new Map(), usedData: new Set<string>() };
    const slot = { module: "main", from, to, isCall: false };
    const check = (target: number) => clearedPointer("main", { ...slot, to: target }, "", build);
    expect(check(to)).toBeDefined();
    expect(check(to + 4)).toBeUndefined();
    build.usedData.add(table);
    expect(check(to)).toBeUndefined();
    build.usedData.clear();
    build.usedData.add(`data_${from.toString(16).padStart(8, "0")}`);
    expect(check(to)).toBeUndefined();
  }
});
