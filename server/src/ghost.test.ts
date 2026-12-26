import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArtIndex, ArtReader } from "@dqix/wire/art";
import { BITS, COLOURS, formatOf, heightOf, PALETTES, widthOf } from "@dqix/wire/ghost";
import { MODEL } from "@dqix/wire/model";
import { type Drawing, ModelResources } from "@dqix/wire/model/drawing";
import { REGIONS } from "@dqix/wire/picture";
import { Decoder, decodeDrawing, Encoder } from "@dqix/wire/stream";
import { TextureReader, textureBytes } from "@dqix/wire/textures";
import { Geometry } from "../../client/src/render/geometry.ts";
import { JOINT_WORDS } from "../../client/src/render/mesh.ts";
import { BUTTONS, Console, loadProgram } from "./console.ts";
import { FieldModels, fieldHero } from "./ghost.ts";
import { shownBy, takePicture } from "./picture.ts";
import { crc32, SLOT } from "./save.ts";
import { texturePaletteSlots, textureSlots } from "./textures.ts";

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;
const withSaves = test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES);

function fixture(name: string, changeGear = false) {
  const save = readFileSync(join(DQIX_PARTY_SAVES, name));
  // Only change the in-memory copy.
  if (changeGear)
    for (const at of [0, SLOT]) {
      save.writeUInt16LE(16256, at + 490);
      save.writeUInt16LE(15291, at + 496);
      save.writeUInt16LE(0xffff, at + 500);
      save.writeUInt16LE(0xffff, at + 504);
      save.writeUInt32LE(crc32(save.subarray(at + 136, at + 28644)), at + 132);
    }
  return save;
}

// Project the submitted palette independently of the vertex shader so
// the camera comparison still checks each vertex, including blended bones.
function projected(picture: Drawing) {
  const polygons = new Geometry().run(picture);
  const positions = [...polygons.positions.subarray(0, polygons.vertexCount * 4)];
  const coordinates = polygons.meshes.flatMap((draw) => {
    if (!draw) return [];
    const { mesh, matrices: m } = draw;
    for (const { x, y, z, joint } of mesh.vertices) {
      for (let k = 0; k < 4; k++) {
        const i = joint * JOINT_WORDS + k;
        positions.push(
          Math.floor((x * (m[i] ?? 0) + y * (m[i + 4] ?? 0) + z * (m[i + 8] ?? 0)) / 4096) + (m[i + 12] ?? 0),
        );
      }
    }
    return [
      {
        uv: mesh.vertices.map((v) => v.uv),
        texture: draw.texture,
        mode: draw.image >>> 30,
        inherited: draw.inherited.slice(0, 4),
      },
    ];
  });
  return { positions, coordinates, vertexCount: positions.length / 4, polygons };
}

withSaves("a Ghost keeps the moving Hero's gear and projects every vertex into the viewer's camera", () => {
  const program = loadProgram(DQIX_ROM);
  function open(name: string, changeGear = false) {
    const save = fixture(name, changeGear);
    const c = new Console(program, { save, bootTime: 1760000000 });
    for (let i = 0; i < 1500; i++) c.frame({ buttons: i >= 600 && i % 200 < 5 ? BUTTONS.a : 0 });
    return c;
  }
  const viewer = open("f0.sav"),
    other = open("f1.sav", true);
  const player = (console: Console, hero = "other") => ({ console, hero });
  const openElsewhere = open("1.sav");
  expect(new FieldModels().visible(viewer, [player(viewer), player(openElsewhere)])).toEqual([]);
  // A damaged checkpoint must not identify memory beyond the display buffer
  // as part of the public drawing, even when both lengths agree.
  const at = other.view.getUint32(other.game.gDrawn.value, true);
  const buffer = new Uint32Array(other.memory.buffer, at, 1);
  const capture = new Uint32Array(other.memory.buffer, other.game.DrawnHero(), 2);
  const length = buffer.slice(),
    originalSpan = capture.slice();
  expect(fieldHero(other)).toBeDefined();
  buffer[0] = capture[1] = 0x20001;
  expect(!!fieldHero(other)).toBe(false);
  capture.set(originalSpan);
  buffer.set(length);
  const encoder = new Encoder(new ArtIndex(program.rom));
  const decoder = new Decoder(new ArtReader(program.rom));
  const view = shownBy(viewer, 1);
  decoder.decode(encoder.encode(view, [], 0));
  function draw() {
    const sent = new FieldModels().visible(viewer, [player(openElsewhere, "elsewhere"), player(other)]);
    expect(sent.map((g) => g.hero)).toEqual(["other"]);
    const packet = encoder.encode(view, [], 0, sent);
    // Includes the full pose on arrival, but no bulk mesh or texture dump.
    expect(packet.length).toBeLessThan(6000);
    const update = decoder.decode(packet);
    expect(update.memory).toEqual([]);
    // Physical addresses and source spans are private to the encoder.
    expect(sent[0]?.textures.length).toBeGreaterThan(0);
    expect(update.ghosts[0]?.models.size).toBeGreaterThan(0);
    expect(update.ghosts[0]?.textures.map(({ bytes, glyphs, ...name }) => name)).toEqual([
      ...(sent[0]?.textures ?? []),
    ]);
    const [ghost] = update.ghosts;
    if (!ghost) throw new Error("Missing field Hero");
    const result = projected(ghost);
    const { polygons } = result;
    const reader = new TextureReader(new ArtReader(program.rom));
    const physical = other.textures.physical.map((set) => reader.resolve(set));
    const control = other.memory.subarray(0x04000240, 0x04000247);
    const seen = new Set<number>();
    for (let i = 0; i < polygons.count; i++) {
      const image = polygons.textures[i] ?? 0;
      const format = formatOf(image);
      if (!format || seen.has(image)) continue;
      seen.add(image);
      const at = (image & 0xffff) << 3;
      const length = (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3;
      const start = (textureSlots(control)[at >> 17] ?? -1) + (at & 0x1ffff);
      expect(textureBytes(ghost.textures, at, length)).toEqual(textureBytes(physical, start, length));
      const palette = (polygons.palettes[i] ?? 0) << (format === 2 ? 3 : 4);
      const colours = (texturePaletteSlots(control)[palette >> 14] ?? -1) + (palette & 0x3fff);
      expect(textureBytes(ghost.textures, PALETTES + palette, (COLOURS[format] ?? 0) * 2)).toEqual(
        textureBytes(physical, colours, (COLOURS[format] ?? 0) * 2),
      );
    }
    expect(seen.size).toBe(8);
    return result;
  }
  const idle = draw();
  for (let i = 0; i < 40; i++) other.frame({ buttons: BUTTONS.left });
  const source = takePicture(other);
  const moving = draw();
  expect(moving.vertexCount).toBeGreaterThan(500);
  // Moving horizontally alone would leave every vertex at the same height.
  const heights = (p: typeof moving) => p.positions.filter((_, i) => i % 4 === 1);
  expect(heights(moving)).not.toEqual(heights(idle));
  expect(takePicture(other).drawing).toEqual(source.drawing);

  // The field camera tracks horizontal movement without turning. Predict
  // the clip-space displacement from the two views, including blended bones.
  const span = other.game.DrawnHero();
  const begin = other.view.getUint32(span, true),
    end = other.view.getUint32(span + 4, true);
  function display(raw: Uint32Array) {
    const { drawing } = decodeDrawing(raw);
    return { drawing, models: new ModelResources(new ArtReader(program.rom)).resolve(drawing) };
  }
  const original = display(source.drawing.subarray(begin, end));
  const native = projected(original);
  const [reverse] = new FieldModels().visible(other, [player(viewer)]);
  if (!reverse) throw new Error("Missing viewer");
  expect(native.vertexCount).not.toBe(projected(display(reverse.drawing)).vertexCount);
  expect(moving.vertexCount).toBe(native.vertexCount);
  expect(moving.coordinates).toEqual(native.coordinates);
  const localStart = viewer.view.getUint32(viewer.game.DrawnHero(), true);
  const local = display(takePicture(viewer).drawing.subarray(localStart));
  const dx =
    ((((local.drawing[31] ?? 0) | 0) - ((original.drawing[31] ?? 0) | 0)) * (original.drawing[3] ?? 0)) /
    4096;
  expect(Math.abs(dx)).toBeGreaterThan(10000);
  let worst = 0;
  for (let i = 0; i < native.vertexCount * 4; i += 4) {
    const error = (moving.positions[i] ?? 0) - (native.positions[i] ?? 0) - dx;
    worst = Math.max(worst, Math.abs((128 * error) / (native.positions[i + 3] ?? 0)));
  }
  expect(worst).toBeLessThan(0.1);

  // The commands and bank mapping can stay identical while a texture changes.
  const snapshot = () => new FieldModels().visible(viewer, [player(other)])[0];
  const before = snapshot();
  expect(snapshot()).toBe(before);
  const texture = before?.textures[0];
  if (!texture) throw Error("Missing texture");
  const key = texture.start;
  const reader = new TextureReader(new ArtReader(program.rom));
  const read = (model: ReturnType<typeof snapshot>) =>
    textureBytes(
      (model?.textures ?? []).map((set) => reader.resolve(set)),
      key,
      4,
    )[0] ?? 0;
  const byte = read(before);
  const bank = textureSlots(other.memory.subarray(0x04000240, 0x04000247))[key >> 17];
  if (bank === undefined || bank < 0) throw Error("Unmapped texture");
  const scratch = 0x02000000;
  const saved = other.view.getUint32(scratch, true);
  other.memory.fill(byte ^ 1, scratch, scratch + 4);
  other.textures.upload(scratch, 0x06800000 + bank + (key & 0x1ffff), 4);
  other.view.setUint32(scratch, saved, true);
  const after = snapshot();
  expect(after?.drawing).toEqual(before?.drawing);
  expect(read(before)).toBe(byte);
  expect(read(after)).toBe(byte ^ 1);
  expect(snapshot()).toBe(after);

  const words = fieldHero(other)?.words;
  if (!words) throw Error("Missing Hero");
  // The recorded model captures mesh changes at draw time. Later re-use of
  // the source allocation must never change a queued snapshot.
  let models = 0;
  for (let i = 0; i < words.length; i += 1 + ((words[i] ?? 0) >>> 8)) {
    if (((words[i] ?? 0) & 255) !== MODEL) continue;
    const model = words[i + 1] ?? 0;
    const first = other.view.getUint8(model);
    other.view.setUint8(model, first ^ 1);
    expect(snapshot()).toBe(after);
    other.view.setUint8(model, first);
    models++;
  }
  expect(models).toBeGreaterThan(1);
  other.memory.fill(0, 0x04000244, 0x04000247);
  expect(other.textures.bindings().some((set) => set.start < PALETTES)).toBe(true);
  expect(snapshot()).toBeUndefined();
  other.memory.fill(0, 0x04000240, 0x04000247);
  expect(snapshot()).toBeUndefined();
});

// The palette of this armour stops after 48 of its format's 256 colours.
withSaves("a Hero in armour with a short palette stays visible", () => {
  const program = loadProgram(DQIX_ROM);
  const save = fixture("f1.sav");
  for (const at of [0, SLOT]) {
    save.writeUInt16LE(13172, at + 488);
    save.writeUInt32LE(crc32(save.subarray(at + 136, at + 28644)), at + 132);
  }
  const c = new Console(program, { save, bootTime: 1760000000 });
  for (let i = 0; i < 1500; i++) c.frame({ buttons: i >= 600 && i % 200 < 5 ? BUTTONS.a : 0 });
  expect(fieldHero(c)).toBeDefined();
  expect(new FieldModels().get(c).ghost("other")).toBeDefined();
});

withSaves("field Heroes use the same commands across movement, camera turns, menus and reconnects", () => {
  const program = loadProgram(DQIX_ROM);
  function open(changeGear = false) {
    const save = fixture("t0.sav", changeGear);
    const c = new Console(program, { save, bootTime: 1760000000, language: 1 });
    for (let i = 0; i < 2000 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
    for (let i = 0; i < 120; i++) c.frame({ buttons: 0 });
    return c;
  }
  const viewer = open();
  const peers = [
    { hero: "regular", console: open() },
    { hero: "changed", console: open(true) },
  ] as const;
  const connection = () => ({
    encoder: new Encoder(program.art),
    decoder: new Decoder(new ArtReader(program.rom)),
  });
  const memory = REGIONS.map(([, size]) => new Uint8Array(size));
  let live = connection();
  let previous: Uint32Array | undefined;
  let received = 0;
  for (let i = 0; i < 145; i++) {
    if (i === 51) {
      live = connection();
    }
    for (const peer of peers)
      peer.console.frame({ buttons: i < 35 ? BUTTONS.left : i < 72 ? BUTTONS.right : 0 });
    viewer.frame({ buttons: i < 20 ? BUTTONS.r : i === 93 ? BUTTONS.x : i === 125 ? BUTTONS.b : 0 });
    const fields = new FieldModels();
    if (i % 7 === 6 && i !== 20) continue;
    const shown = shownBy(viewer, i + 1, fields);
    const active = i === 36 ? [] : [...peers];
    const models = fields.visible(viewer, active);
    if (i === 133) {
      const restored = shownBy(viewer.copy(), i + 1);
      expect(restored.drawing).toEqual(shown.drawing);
      expect(restored.scene.hero).toBeDefined();
    }
    const actual = live.decoder.decode(live.encoder.encode(shown, [], 0, models));
    // Send just the 3D commands and actors to a fresh decoder, independent
    // of both the live delta history and the current menu's video uploads.
    const fresh = connection();
    const entire = fresh.encoder.encode(
      {
        frame: 0,
        drawingNumber: -2,
        memory,
        drawing: shown.drawing,
        scene: shown.scene,
        movie: null,
      },
      [],
      0,
      models,
    );
    const expected = fresh.decoder.decode(entire);
    expect(Bun.deepEquals(actual.ghosts, expected.ghosts), `tick ${i}`).toBe(true);
    expect(actual.drawing).toEqual(expected.drawing);
    expect(actual.models).toEqual(expected.models);
    expect(actual.ghosts).toHaveLength(models.length);
    received += actual.ghosts.length;
    const [regular, changed] = actual.ghosts;
    if (i === 0) expect(regular?.models).not.toEqual(changed?.models);
    if (i === 20) {
      const [second] = fields.visible(peers[1].console, active);
      expect(second).toBe(models[0]);
      const local = fields.get(peers[0].console).hero;
      expect(second?.drawing).toEqual(local?.words);
      expect(regular?.drawing[22]).not.toBe(second?.drawing[18]);
      expect(regular?.drawing[22]).toBe(actual.drawing[(actual.scene.hero?.[0] ?? 0) + 22]);
    }
    if (i === 30) expect(previous).not.toEqual(regular?.drawing);
    previous = regular?.drawing;
  }
  expect(received).toBeGreaterThan(100);
});
