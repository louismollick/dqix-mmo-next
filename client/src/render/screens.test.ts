import { expect, test } from "bun:test";
import { readerLines, type TextBox } from "../game/reader-text";
import { BRUSH, FlatPicture } from "./flat.ts";
import { Polygons } from "./geometry.ts";
import { Layout } from "./layout.ts";
import { nameplate, portraitBox } from "./portrait.ts";
import { backgroundCrop, classic, extraWidth, stylus } from "./screens.ts";

function award(overlays: number[], panels = false) {
  const main = new FlatPicture();
  main.hasWorld = true;
  const second = new FlatPicture();
  for (let y = 17; y < 93; y++) {
    second.layers.fill(16 << 2, 256 * y + 37, 256 * y + 219);
    second.brushes.fill(BRUSH.BORDER, 256 * y + 37, 256 * y + 219);
  }
  if (panels) second.brushes[1] = BRUSH.SPRITE_TEXT;
  return new Layout(43).update({
    main,
    second,
    isMainOnTop: true,
    polygons: new Polygons(),
    scene: { overlays, place: 1, map: "", vitals: { battle: true, active: -1, members: [] } },
    movie: null,
  });
}

test("a fresh display sees battle rewards without seeing a command first", () => {
  expect(award([0]).pieces.some((p) => p.solid === 0.7)).toBe(true);
  expect(award([3]).pieces.some((p) => p.solid === 0.7)).toBe(false);
});
test("party text keeps the last command window in place while the active member clears", () => {
  const plan = award([0], true);
  expect(plan.pieces.find((p) => p.solid === 0.85)?.part).toMatchObject({ x: 37, y: 17, w: 182, h: 76 });
  expect(plan.pieces.some((p) => p.solid === 0.7)).toBe(false);
});
test("Classic keeps a full lower screen with a separate non-interactive upper screen", () => {
  for (const mainOnTop of [true, false]) {
    const plan = classic(award([0]), 1280, 720, mainOnTop, false);
    expect(plan.pieces.map((p) => p.from)).toEqual(mainOnTop ? ["second", "main"] : ["main", "second"]);
    expect(stylus(plan, 1280, 720, mainOnTop, { x: 0.5, y: 0.5 })).toEqual({ x: 128, y: 96 });
    expect(stylus(plan, 1280, 720, mainOnTop, { x: 0.01, y: 0.5 })).toBeUndefined();
    expect(stylus(plan, 1280, 720, mainOnTop, { x: 0.8, y: 0.9 })).toBeUndefined();
  }
});
test("a click goes to the lower screen's original coordinates after scaling", () => {
  const plan = award([0]);
  const box = plan.pieces.find((p) => p.solid === 0.7)?.to;
  if (!box) throw new Error("no award");
  expect(stylus(plan, 684, 384, true, { x: 0.5, y: (box.y + box.h / 2) / 192 })).toEqual({ x: 128, y: 55 });
  expect(stylus(plan, 684, 384, true, { x: 0.5, y: 0.95 })).toBeUndefined();
});

test("a portrait stays centred on the Hero through letterboxing and Classic scaling", () => {
  const model = new Polygons();
  model.vertexCount = 2;
  model.positions.set([-10, 20, 0, 96, 10, -20, 0, 96]);
  const main = new FlatPicture();
  main.hasWorld = true;
  const plan = new Layout(43).update({
    main,
    second: new FlatPicture(),
    isMainOnTop: false,
    polygons: new Polygons(),
    scene: { overlays: [3], place: 1, map: "" },
    movie: null,
  });
  for (const screen of [plan, classic(plan, 1368, 768, false, false)]) {
    const box = portraitBox(model, screen, 1368, 768);
    if (!box) throw new Error("Missing portrait");
    expect(box.x + box.w / 2).toBeCloseTo(684);
    expect(box.y).toBeCloseTo((76 - 0.8) * 4);
    expect(box.w / box.h).toBeCloseTo(0.75);
  }
  model.positions[1] = 96;
  expect(portraitBox(model, plan, 1368, 768)).toBeUndefined();
  for (const [head, feet] of [
    [150, 191],
    [60, 75],
  ] as const) {
    model.positions.set([-10, 96 - head, 0, 96, 10, 96 - feet, 0, 96]);
    expect(portraitBox(model, plan, 1368, 768)).toBeUndefined();
    expect(nameplate(model, plan, 1368, 768)).toEqual({ x: 0.5, y: head / 192 });
  }
  model.positions[1] = 100;
  expect(nameplate(model, plan, 1368, 768)).toBeUndefined();
});

test("Enhanced follows phone rotation and keeps the lower screen touch target centred", () => {
  const layout = new Layout();
  const main = new FlatPicture();
  main.hasWorld = true;
  const shown = {
    main,
    second: new FlatPicture(),
    isMainOnTop: false,
    polygons: new Polygons(),
    scene: { overlays: [3], place: 1, map: "" },
    movie: null,
  };
  for (const [w, h, side] of [
    [1280, 720, 43],
    [844, 390, 80],
    [2532, 1170, 80],
    [390, 844, 0],
    [3440, 1200, 128],
  ] as const) {
    expect(extraWidth(w, h)).toBe(side);
    const plan = layout.update(shown, extraWidth(w, h));
    expect(plan.width).toBe(256 + side * 2);
    const point = stylus(plan, w, h, false, { x: 0.5, y: 0.5 });
    expect(point?.x).toBeCloseTo(128, 0);
    expect(point?.y).toBeCloseTo(96, 0);
    if (side > 0) expect(stylus(plan, w, h, false, { x: 0.02, y: 0.5 })).toBeUndefined();
  }
});

test("resizing an open menu crops its old view evenly within the available scenery", () => {
  for (const [side, held] of [
    [80, 0],
    [0, 80],
    [43, 43],
    [128, 43],
  ] as const) {
    const { x, y, w, h } = backgroundCrop(side, held);
    expect(x + w / 2).toBeCloseTo(128);
    expect(y + h / 2).toBeCloseTo(96);
    expect(x).toBeGreaterThanOrEqual(-held);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(w / h).toBeCloseTo((256 + 2 * side) / 192);
  }
});

test("the guestbook fading in over the inn cannot replace its own backdrop", () => {
  const main = new FlatPicture();
  main.hasWorld = true;
  const polygons = new Polygons();
  polygons.count = 1;
  polygons.vertexCount = 4;
  polygons.corners.set([0, 1, 2, 3]);
  polygons.positions.set([-96, 96, 0, 96, 96, 96, 0, 96, 96, -96, 0, 96, -96, -96, 0, 96]);
  const shown = {
    main,
    second: new FlatPicture(),
    isMainOnTop: false,
    polygons,
    scene: { overlays: [3], place: 50101, map: "" },
    movie: null,
  };
  const layout = new Layout(43);
  main.front.fill(1 << 24);
  expect(layout.update(shown).keepsWorld).toBe(true);
  main.front.fill(2 << 24);
  main.worldWeight = 8;
  for (let i = 0; i < 20; i++) expect(layout.update(shown).keepsWorld).toBe(false);
});

test("reader text follows shifted windows, wrapped sentences, cropped pages and letterboxing", () => {
  const plan = award([0]);
  plan.movesWindows = true;
  plan.world.moves = Float32Array.of(1);
  plan.flat.moves[0] = 1;
  plan.pieces = [
    {
      from: "main",
      part: { x: -43, y: 0, w: 342, h: 192 },
      to: { x: 0, y: 0, w: 342, h: 192 },
      solid: 1,
      only: 0,
      light: 1,
    },
    {
      from: "second",
      part: { x: 16, y: 20, w: 80, h: 64 },
      to: { x: 120, y: 20, w: 40, h: 32 },
      solid: 1,
      only: 0,
      light: 1,
    },
  ];
  const box: TextBox = { x: 0, y: 0, w: 12, h: 12, text: "本", move: "background" };
  const lines = readerLines(
    plan,
    684,
    400,
    [box, { ...box, y: 20, move: 0, text: "rune", continued: true }, { ...box, move: "sprite", text: "次" }],
    [box, { ...box, x: 20, y: 20, text: "戻る" }],
  );
  expect(
    lines.map((l) => [l.group, Math.round(l.x * 684), Math.round(l.y * 400), Math.round(l.width * 684)]),
  ).toEqual([
    [0, 172, 8, 24],
    [0, 172, 48, 24],
    [2, 86, 8, 24],
    [3, 244, 48, 12],
  ]);
});
