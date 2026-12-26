import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ArtIndex, ArtReader } from "@dqix/wire/art";
import { MODEL_CONFIG } from "@dqix/wire/commands";
import { BITS, COLOURS, formatOf, heightOf, PALETTES, widthOf } from "@dqix/wire/ghost";
import { DRAW_FROM_MEMORY } from "@dqix/wire/picture";
import { Decoder, decodeDrawing, Encoder } from "@dqix/wire/stream";
import { Geometry } from "../../client/src/render/geometry.ts";
import { Memory } from "../../client/src/render/memory.ts";
import { JOINT_WORDS } from "../../client/src/render/mesh.ts";
import { BUTTONS, Console, loadProgram } from "./console.ts";
import { FieldModels, fieldHero } from "./ghost.ts";
import { shownBy, takePicture } from "./picture.ts";
import { crc32, SLOT } from "./save.ts";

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
function projected(drawing: Uint32Array, lists: ReadonlyMap<number, Uint8Array>) {
  const polygons = new Geometry().run(drawing, lists);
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
    expect(sent[0]?.source?.addresses.size).toBeGreaterThan(0);
    expect(update.ghosts[0]?.lists).toEqual(sent[0]?.lists);
    expect(update.ghosts[0]?.textures).toEqual(sent[0]?.textures);
    const [ghost] = update.ghosts;
    if (!ghost) throw new Error("Missing field Hero");
    const result = projected(ghost.drawing, ghost.lists);
    const { polygons } = result;
    const memory = new Memory();
    memory.load(takePicture(other).memory);
    const seen = new Set<number>();
    for (let i = 0; i < polygons.count; i++) {
      const image = polygons.textures[i] ?? 0;
      const format = formatOf(image);
      if (!format || seen.has(image)) continue;
      seen.add(image);
      const at = (image & 0xffff) << 3;
      const length = (widthOf(image) * heightOf(image) * (BITS[format] ?? 0)) >> 3;
      const start = (memory.textureSlots()[at >> 17] ?? -1) + (at & 0x1ffff);
      expect(ghost.textures.get(at)).toEqual(memory.banks.bytes.subarray(start, start + length));
      const palette = (polygons.palettes[i] ?? 0) << (format === 2 ? 3 : 4);
      const colours = (memory.texturePaletteSlots()[palette >> 14] ?? -1) + (palette & 0x3fff);
      expect(ghost.textures.get(PALETTES + palette)).toEqual(
        memory.banks.bytes.subarray(colours, colours + (COLOURS[format] ?? 0) * 2),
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
  const original = decodeDrawing(source.drawing.subarray(begin, end)).drawing;
  const native = projected(original, source.lists);
  const [reverse] = new FieldModels().visible(other, [player(viewer)]);
  if (!reverse) throw new Error("Missing viewer");
  expect(native.vertexCount).not.toBe(
    projected(decodeDrawing(reverse.drawing).drawing, reverse.lists).vertexCount,
  );
  expect(moving.vertexCount).toBe(native.vertexCount);
  expect(moving.coordinates).toEqual(native.coordinates);
  const localStart = viewer.view.getUint32(viewer.game.DrawnHero(), true);
  const local = decodeDrawing(takePicture(viewer).drawing.subarray(localStart)).drawing;
  const dx = ((((local[31] ?? 0) | 0) - ((original[31] ?? 0) | 0)) * (original[3] ?? 0)) / 4096;
  expect(Math.abs(dx)).toBeGreaterThan(10000);
  let worst = 0;
  for (let i = 0; i < native.vertexCount * 4; i += 4) {
    const error = (moving.positions[i] ?? 0) - (native.positions[i] ?? 0) - dx;
    worst = Math.max(worst, Math.abs((128 * error) / (native.positions[i + 3] ?? 0)));
  }
  expect(worst).toBeLessThan(0.1);

  // The commands and bank mapping can stay identical while a texture changes.
  const snapshot = () => new FieldModels().visible(viewer, [player(other)], program.art)[0];
  const before = snapshot();
  expect(snapshot()).toBe(before);
  const texture = before?.source?.addresses.entries().next().value;
  if (!texture) throw Error("Missing texture");
  const [key, address] = texture;
  const byte = other.view.getUint8(address);
  other.view.setUint8(address, byte ^ 1);
  const after = snapshot();
  expect(after?.drawing).toEqual(before?.drawing);
  expect(before?.textures.get(key)?.[0]).toBe(byte);
  expect(after?.textures.get(key)?.[0]).toBe(byte ^ 1);
  expect(snapshot()).toBe(after);

  const words = fieldHero(other)?.words;
  if (!words) throw Error("Missing Hero");
  // Every referenced mesh, including short equipment and shadow lists,
  // must invalidate the capture even when the draw commands are unchanged.
  let id = 0,
    short = 0;
  for (let i = 0; i < words.length; i += 1 + ((words[i] ?? 0) >>> 8)) {
    if (words[i] !== (0x200 | DRAW_FROM_MEMORY)) continue;
    id++;
    if ((words[i + 2] ?? 0) < 256) short++;
    const mesh = words[i + 1] ?? 0;
    const first = other.view.getUint8(mesh);
    other.view.setUint8(mesh, first ^ 1);
    const changed = snapshot();
    other.view.setUint8(mesh, first);
    expect(changed?.drawing).toEqual(after?.drawing);
    expect(after?.lists.get(id)?.[0]).toBe(first);
    expect(changed?.lists.get(id)?.[0]).toBe(first ^ 1);
  }
  expect(short).toBeGreaterThan(0);
  expect(snapshot()?.lists).toEqual(after?.lists);
  other.memory.fill(0, 0x04000240, 0x04000247);
  expect(snapshot()).toBeUndefined();
});

withSaves("verified local poses match ordinary frames across motion, fallback and fresh streams", () => {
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
  const connection = (compact: boolean | "local" = false) => ({
    encoder: new Encoder(program.art, undefined, compact),
    decoder: new Decoder(new ArtReader(program.rom)),
  });
  let compact = connection("local"),
    plain = connection();
  const missing = connection("local");
  let eligible = 0,
    compactModels = 0;
  let previous: Uint32Array | undefined;
  const fallbacks: [number, number][] = [];
  for (let i = 0; i < 145; i++) {
    if (i === 51) {
      compact = connection("local");
      plain = connection();
    }
    for (const peer of peers)
      peer.console.frame({ buttons: i < 35 ? BUTTONS.left : i < 72 ? BUTTONS.right : 0 });
    viewer.frame({ buttons: i < 20 ? BUTTONS.r : i === 93 ? BUTTONS.x : i === 125 ? BUTTONS.b : 0 });
    const fields = new FieldModels();
    const shown = shownBy(viewer, i + 1, program.art, fields);
    if (i === 133) {
      // A fresh encoder cannot rely on its last pose from before the menu.
      compact = connection("local");
      const resumed = viewer.copy();
      const restored = shownBy(resumed, i + 1, program.art);
      expect(restored.pose?.()).toBeDefined();
      expect(restored.pose?.()).toEqual(shown.pose?.());
    }
    let active = i === 36 ? [] : [...peers];
    if (i === 28) {
      // A fresh console without animation origins must fall back for both views.
      const copy = peers[0].console.copy();
      copy.origins.ranges = [];
      active = [{ ...peers[0], console: copy }, peers[1]];
      expect(shownBy(copy, i + 1, program.art, fields).pose?.()).toBeUndefined();
    }
    if (i === 110) expect(shown.scene.overlays).toContain(2);
    if (i === 140) expect(shown.scene.overlays).not.toContain(2);
    const models = fields.visible(viewer, active, program.art);
    const vanilla = fields.visible(viewer, active);
    if (i === 28) {
      expect(models[0]).toBe(vanilla[0]);
      const copy = active[0]?.console;
      if (!copy) throw Error("Missing copied Hero");
      copy.origins.ranges = peers[0].console.origins.ranges;
      expect(new FieldModels().visible(viewer, active, program.art)[0]?.pose).toBeDefined();
    }
    const count = i >= 93 && i < 133 ? 0 : active.length;
    expect(models.map((m) => m.hero)).toEqual(peers.slice(0, count).map((m) => m.hero));
    eligible += count;
    const shared = new Map();
    const message = compact.encoder.encode(shown, [], i, models, shared);
    const expected = plain.decoder.decode(plain.encoder.encode(shown, [], i, vanilla, shared));
    if (i < 28) missing.decoder.decode(missing.encoder.encode(shown, [], i));
    if (i === 28) expect(() => missing.decoder.decode(message)).toThrow("Lost pose history");
    const actual = compact.decoder.decode(message);
    expect(actual.frame).toBe(i + 1);
    expect(actual.drawing).toEqual(expected.drawing);
    expect(actual.ghosts).toHaveLength(count);
    expect(expected.ghosts).toHaveLength(count);
    for (const [slot, { pose, ...ghost }] of actual.ghosts.entries()) {
      if (pose) compactModels++;
      else fallbacks.push([i, slot]);
      expect(Bun.deepEquals(ghost, expected.ghosts[slot]), `tick ${i}, slot ${slot}`).toBe(true);
    }
    const [regular, changed] = actual.ghosts;
    if (i === 0) expect(regular?.lists).not.toEqual(changed?.lists);
    if (i === 20) {
      // Each viewer gets its own projection. Only the public pose remaps mesh addresses.
      const [second] = fields.visible(peers[1].console, active);
      expect(second).toBe(vanilla[0]);
      expect(second?.pose).toBeUndefined();
      expect(second?.drawing).toBe(models[0]?.drawing);
      expect(second?.lists).toBe(models[0]?.lists);
      expect(second?.textures).toBe(models[0]?.textures);
      const local = shownBy(peers[0].console, i + 1, program.art, fields);
      const pose = local.pose?.();
      expect(pose).toBeDefined();
      expect(local.pose?.()).toBe(pose);
      expect(pose).toEqual(shownBy(peers[0].console, i + 1, program.art).pose?.());
      // The viewer turned, the source camera did not.
      expect(regular?.drawing[22]).not.toBe(models[0] && decodeDrawing(models[0].drawing).drawing[22]);
      expect(regular?.drawing[22]).toBe(actual.drawing[(actual.scene.hero?.[0] ?? 0) + 22]);
    }
    // A one-tick delay must fail even after the viewer stops turning.
    if (i === 30) expect(previous).not.toEqual(expected.ghosts[0]?.drawing);
    previous = regular?.drawing;
  }
  // Hiding, a new stream or a menu return must never use the live clock
  // of the next frame. Only the missing animation origins cause a fallback.
  expect(fallbacks).toEqual([[28, 0]]);
  expect(compactModels).toBe(eligible - 1);
});

withSaves(
  "local Hero poses preserve the full drawing and Ghost camera through skipped frames and fallback",
  () => {
    const program = loadProgram(DQIX_ROM);
    function open(gear: boolean) {
      const c = new Console(program, { save: fixture("t0.sav", gear), bootTime: 1760000000, language: 1 });
      for (let i = 0; i < 2000 && !c.game.party_ready(0); i++)
        c.frame({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
      for (let i = 0; i < 120; i++) c.frame({ buttons: 0 });
      return c;
    }
    const viewer = open(true);
    const peer = open(false);
    const connection = (mode: boolean | "local") => ({
      encoder: new Encoder(program.art, undefined, mode),
      decoder: new Decoder(new ArtReader(program.rom)),
    });
    let plain = connection(false);
    let compact = connection(true);
    let local = connection("local");
    let samples = 0,
      delivered = 0,
      localBytes = 0,
      compactBytes = 0;
    for (let i = 0; i < 180; i++) {
      viewer.frame({
        buttons: i < 40 ? BUTTONS.left : i < 80 ? BUTTONS.right | BUTTONS.r : i < 120 ? BUTTONS.l : 0,
      });
      peer.frame({ buttons: i < 80 ? BUTTONS.right : 0 });
      if (i === 35 || i === 36 || i === 96) continue;
      if (i === 63) {
        plain = connection(false);
        compact = connection(true);
        local = connection("local");
      }
      const fields = new FieldModels();
      const shown = shownBy(viewer, i + 1, program.art, fields);
      const others = [{ console: peer, hero: "other" }];
      const sources = fields.visible(viewer, others);
      const models = fields.visible(viewer, others, program.art);
      const range = shown.scene.hero;
      if (!range) throw Error("Missing field Hero");
      expect(shown.drawing[range[0]]).toBe(MODEL_CONFIG);
      // The body, clothes and shadow use three compact configurations.
      expect(decodeDrawing(shown.drawing.subarray(...range)).drawing.length).toBe(range[1] - range[0] + 45);
      const sample = shown.pose;
      shown.pose = () => {
        samples++;
        if (i >= 44 && i < 50) return;
        const pose = sample?.();
        if (!pose) throw Error(`Unexpected local fallback at tick ${i}`);
        return pose;
      };
      const before = samples;
      const expected = plain.decoder.decode(plain.encoder.encode(shown, [], 0, sources));
      const previous = compact.encoder.encode(shown, [], 0, models);
      const old = compact.decoder.decode(previous);
      expect(samples).toBe(before);
      const packet = local.encoder.encode(shown, [], 0, models);
      const current = local.decoder.decode(packet);
      expect(current.drawing).toEqual(decodeDrawing(shown.drawing).drawing);
      expect(current.drawing).toEqual(expected.drawing);
      expect(current.lists).toEqual(expected.lists);
      expect(current.ghosts[0]?.drawing).toEqual(expected.ghosts[0]?.drawing);
      expect(Bun.deepEquals(old, current), `tick ${i}`).toBe(true);
      if (i === 0 || i === 44 || i === 50) {
        // Force a second drawing with no display memory changes. Its format
        // follows the frame number, input and region terminator.
        local.encoder.invalidateDrawing();
        const again = local.encoder.encode(shown, [], 0, models);
        expect(again[3]).toBe(i === 44 ? 4 : 12);
        expect(local.decoder.decode(again).drawing).toEqual(decodeDrawing(shown.drawing).drawing);
      }
      if (i !== 0 && i !== 63) {
        localBytes += packet.length;
        compactBytes += previous.length;
      }
      delivered++;
    }
    expect(samples).toBeGreaterThan(60);
    expect(samples).toBeLessThan(delivered);
    expect(localBytes).toBeLessThan(compactBytes);

    // Unchanged mesh addresses do not guarantee unchanged contents. Damage
    // only a private picture, leaving the game's memory alone.
    const picture = takePicture(viewer);
    const mesh = picture.lists.values().next().value;
    if (!mesh) throw Error("Missing field mesh");
    const encoder = new Encoder(program.art, undefined, "local");
    encoder.background(picture);
    mesh[0] = 0xff;
    encoder.invalidateDrawing();
    expect(() => encoder.background(picture)).toThrow("Unknown model command");
  },
);
