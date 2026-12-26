// Run each field save independently. The suffix of the movie is a source of
// realistic controls, not a claim that Quick Save preserved the DS scheduler.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ArtReader } from "@dqix/wire/art";
import { Decoder, Encoder, type Update } from "@dqix/wire/stream";
import { type Binding, TextureReader, type Textures } from "@dqix/wire/textures";
import { Geometry, type Polygons } from "../../client/src/render/geometry.ts";
import { BUTTONS, Console, type Input, loadProgram, type Program } from "../src/console.ts";
import { FieldModels } from "../src/ghost.ts";
import { shownBy } from "../src/picture.ts";
import { hasQuickSave, summarize } from "../src/save.ts";
import { readVitals } from "../src/vitals.ts";
import { newDirectory } from "./library.ts";
import { bootTime, referenceMovie } from "./replay.ts";

const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const windowSize = 360;

// Hash what reaches the renderer. Untextured surfaces have no palette
// or UVs, even if an earlier draw left values in those registers.
const meshes = new WeakMap<object, string>();
export function geometryDigest(p: Polygons) {
  const hash = createHash("sha256").update(JSON.stringify([p.mode, p.count, p.vertexCount]));
  hash.update(p.positions.subarray(0, p.vertexCount * 4)).update(p.colours.subarray(0, p.vertexCount * 4));
  for (let i = 0; i < p.count; i++) {
    const draw = p.meshes[i];
    const image = p.textures[i] ?? 0;
    const textured = (image >>> 26) & 7;
    const viewport = draw?.viewport ?? p.viewports[p.places[i] ?? 0];
    hash.update(JSON.stringify([p.attributes[i], image, textured ? p.palettes[i] : 0, viewport]));
    if (draw) {
      let id = meshes.get(draw.mesh);
      if (!id) {
        const { vertices, corners } = draw.mesh;
        // JSON omits undefined fields. Keep missing attributes distinct from black and (0, 0).
        const points = vertices.map((v) => ({ ...v, colour: v.colour ?? null, uv: v.uv ?? null }));
        id = createHash("sha256")
          .update(JSON.stringify([points, corners]))
          .digest("hex");
        meshes.set(draw.mesh, id);
      }
      hash.update(id).update(draw.matrices).update(draw.material).update(draw.lights);
      if (textured && image >>> 30) hash.update(draw.texture);
    } else {
      const corners = p.corners.subarray(i * 4, i * 4 + 4);
      hash.update(corners);
      if (textured) for (const v of corners) hash.update(p.coordinates.subarray(v * 2, v * 2 + 2));
    }
  }
  return hash.digest("hex");
}

function changedRuns(
  rows: Update["memory"],
  base: number,
  now: Uint8Array<ArrayBuffer>,
  previous: Uint8Array,
) {
  let start = -1,
    end = -1;
  const emit = () => {
    if (start >= 0) rows.push({ address: base + start, data: now.subarray(start, end) });
  };
  const a = new Uint32Array(now.buffer, now.byteOffset, now.length / 4),
    b = new Uint32Array(previous.buffer, previous.byteOffset, previous.length / 4);
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const at = (i * 4) & ~31;
    if (start < 0 || at > end + 32) {
      emit();
      start = at;
    }
    end = at + 32;
    i |= 7;
  }
  emit();
}

// A new letter can own exactly the old dots. The original hashes record
// pixel changes only. Reconstruct their runs from the decoded bytes,
// including the unchanged tile between two adjacent runs.
function pixelChanges() {
  const tiles = new Map<number, Uint8Array>();
  return (memory: Update["memory"]) => {
    const rows: Update["memory"] = [];
    for (const row of memory) {
      const { address, data } = row;
      if (address < 0x06000000 || address >= 0x06800000) {
        rows.push(row);
        continue;
      }
      const page = address & ~0xfffff;
      let previous = tiles.get(page);
      if (!previous) {
        previous = new Uint8Array(0x80000);
        tiles.set(page, previous);
      }
      const saved = previous.subarray(address - page, address - page + data.length);
      changedRuns(rows, address, data, saved);
      saved.set(data);
    }
    return rows;
  };
}

// The golden hashes include every transfer, even to a bank that no
// material currently uses. Expand the named sources, then reproduce the
// original 32-byte runs, coalescing runs one piece apart.
function bankChanges(program: Program) {
  const reader = new TextureReader(new ArtReader(program.rom));
  const base = 0x06800000;
  const previous = new Uint8Array(0xa4000);
  const palettes = new Uint8Array(0x24000);
  let last: Textures | undefined;
  let previousNames: readonly Binding[] | undefined;
  return (c: Console, { textures, memory }: Update) => {
    const changed = memory.filter((m) => m.address >= base && m.address < base + previous.length);
    const names = c.textures.bindings();
    if (last === textures && previousNames === names && !changed.length) return memory;
    previousNames = names;
    last = textures;
    if (
      textures.length !== names.length ||
      textures.some(({ bytes, glyphs, ...name }, i) => !Bun.deepEquals(name, names[i]))
    )
      throw Error("Different texture bindings");
    const now = new Uint8Array(previous.length);
    for (const { address, data } of changed) palettes.set(data, address - base - 0x80000);
    now.set(palettes, 0x80000);
    // Only inactive banks need names from the checkpoint. Prefer exactly
    // what the browser received for every source used on screen.
    const decoded = new Map(textures.map((t) => [t.name, t.bytes]));
    for (const ref of c.textures.physical) {
      const bytes = decoded.get(ref.name) ?? reader.resolve(ref).bytes;
      now.set(bytes.subarray(ref.offset, ref.offset + ref.end - ref.start), ref.start);
    }
    const rows = memory.filter((m) => m.address < base);
    changedRuns(rows, base, now, previous);
    previous.set(now);
    rows.push(...memory.filter((m) => m.address >= base + previous.length));
    return rows;
  };
}

export function comparePictures(program: Program) {
  let misses = 0;
  const missing = () => {
    misses++;
  };
  const complete = new Encoder(program.art, missing),
    tracked = new Encoder(program.art, missing);
  const geometry = new Geometry();
  const expandBanks = bankChanges(program);
  const browser = new Decoder(new ArtReader(program.rom));
  return {
    get misses() {
      return misses;
    },
    restore() {
      complete.invalidateDrawing();
      tracked.invalidateDrawing();
    },
    check(c: Console, frame: number) {
      try {
        const shown = shownBy(c, frame);
        // Keep the comparison independent of dirty-page tracking.
        const { video, ...full } = shown;
        const raw = complete.encode(full, c.sound.messages, frame);
        const packet = tracked.encode(shown, c.sound.messages, frame);
        if (!Bun.deepEquals(raw, packet)) throw Error(`Encoded pictures differ at tick ${frame}`);
        const current = browser.decode(packet);
        return {
          ...current,
          polygons: geometry.run(current),
          memory: expandBanks(c, current),
        };
      } catch (error) {
        throw new Error(`Picture at server tick ${frame}`, { cause: error });
      }
    },
  };
}

function scenario(program: Program, save: Uint8Array, inputs: Input[], expected?: string[]) {
  const c = new Console(program, { bootTime, save });
  for (let i = 0; i < 2400 && !c.game.party_ready(0); i++) c.frame({ buttons: i % 24 < 4 ? BUTTONS.a : 0 });
  if (
    !hasQuickSave(save) ||
    !c.game.party_ready(0) ||
    c.view.getUint16(0x020fb3f0, true) !== summarize(save)?.map
  )
    throw Error("Could not resume save");
  const rows: string[] = [];
  let frame = 0;
  function match(row: string) {
    if (expected && expected[rows.length] !== row)
      throw Error(`First difference at tick ${frame}: expected ${expected[rows.length]}, received ${row}`);
    rows.push(row);
  }
  match(digest(save));
  const viewers = comparePictures(program);
  const pixels = pixelChanges();
  let bindings: Textures | undefined;
  let names = "";
  const start = c.state();
  function tick(input: Input) {
    frame++;
    c.frame(input);
    const current = viewers.check(c, frame);
    // Texture and palette keys can be rebound without changing the polygon list.
    if (bindings !== current.textures) {
      bindings = current.textures;
      names = createHash("sha256")
        .update(
          JSON.stringify(
            bindings.map(({ start, end, offset, size, name }) => [start, end, offset, size, name]),
          ),
        )
        .digest("hex");
    }
    // Hero addresses change with the encoding. Compare the selected model range.
    const { hero, ...scene } = current.scene;
    const range = hero?.map((end) => [...current.models.keys()].filter((at) => at < end).length);
    const state = 0x020f33d8;
    const player = c.view.getUint32(state + 8, true);
    // Compare decoded content with the frozen build independently of packet encoding.
    const hash = createHash("sha256")
      .update(JSON.stringify([scene, range, current.movie, current.sound]))
      .update(names)
      .update(geometryDigest(current.polygons));
    for (const { address, data } of pixels(current.memory))
      hash.update(`m${address}:${data.length}:`).update(data);
    hash
      .update(c.memory.subarray(state + 0x5cb0, state + 0x5cc0))
      .update(c.memory.subarray(0x02108844, 0x02108b77))
      .update(c.memory.subarray(state + 0x2a10, state + 0x2a04 + 0xf78))
      .update(c.memory.subarray(player + 0x44, player + 0x50))
      .update(JSON.stringify(readVitals(c, true)))
      .update(String(viewers.misses));
    match(hash.digest("hex"));
  }
  try {
    for (const input of inputs) tick(input);
    const portable = c.portable(save);
    match(portable ? digest(portable) : "busy");
    // Keep the connection through a restore. Both encoders must resend the drawing.
    c.restore(start);
    viewers.restore();
    // Field control returns before the game accepts the first menu key.
    let opened = false;
    for (let i = 0; i < 120; i++) {
      tick({ buttons: i >= 24 && i < 28 ? BUTTONS.x : i >= 74 && i < 78 ? BUTTONS.b : 0 });
      opened ||= c.memory[0x01ffd364] === 2;
    }
    if (!opened || !c.game.party_ready(0)) throw Error("Menu did not open and return to the field");
    match(digest(c.save));
    if (expected && rows.length !== expected.length) throw Error("Wrong number of ticks");
  } catch (error) {
    throw new Error(`Tick ${frame}`, { cause: error });
  }
  return { rows, misses: viewers.misses };
}

// Both Heroes walk into the lounge. The visitor appears in the viewer's
// camera as a Ghost and in the inn's guest atlas as a separate model.
function lounge(program: Program, saves: string) {
  function enter(index: number) {
    const save = readFileSync(join(saves, `${index}.sav`));
    const c = new Console(program, { save, bootTime: 1760000000 });
    for (let i = 0; i < 2000 && !c.guestbook; i++)
      c.frame({ buttons: i >= 600 && i % 200 < 5 ? BUTTONS.a : 0 });
    return c;
  }
  const viewer = enter(1),
    other = enter(2);
  if (!viewer.canvass({ player: other, greeting: true })) throw Error("Could not register guest");
  for (let i = 0; i < 240; i++)
    for (const c of [viewer, other]) c.frame({ buttons: i < 90 ? BUTTONS.left : 0 });
  const fields = new FieldModels();
  const visible = fields.visible(viewer, [{ console: other, hero: "visitor" }]);
  const packet = new Encoder(program.art).encode(shownBy(viewer, 240, fields), [], 240, visible);
  const { ghosts, guests } = new Decoder(new ArtReader(program.rom)).decode(packet);
  if (ghosts.length !== 1 || guests.length !== 1) throw Error("Expected one Ghost and one inn guest");
  const hash = createHash("sha256");
  for (const actor of [...ghosts, ...guests]) {
    const polygons = new Geometry().run(actor);
    if (!polygons.count || !actor.textures.length) throw Error("Empty lounge model");
    hash.update(geometryDigest(polygons));
    for (const { start, end, offset, size, name, bytes } of actor.textures)
      hash.update(JSON.stringify([start, end, offset, size, name])).update(bytes);
  }
  return hash.digest("hex");
}

if (import.meta.main) {
  const {
    DQIX_PARTY_SAVES: party,
    DQIX_STORY_SAVES: dir,
    DQIX_MOVIE_INPUT: movie,
    DQIX_ROM: rom,
  } = process.env;
  const [mode, baseline, part = "0/1", ...extra] = process.argv.slice(2);
  // Processes share a check by position. 0/8 to 7/8 cover everything, 0/40 alone is a sample.
  const [index = Number.NaN, count = Number.NaN] = part.split("/").map(Number);
  const whole = part === "0/1";
  if (
    !party ||
    !dir ||
    !rom ||
    !movie ||
    !baseline ||
    extra.length ||
    !(index >= 0 && index < count) ||
    (mode !== "check" && !(mode === "record" && whole))
  )
    throw Error(
      "Usage: set DQIX_PARTY_SAVES, DQIX_STORY_SAVES, DQIX_ROM, DQIX_MOVIE_INPUT and run bun server/test/story.ts record BASELINE | check BASELINE [PART/PARTS]",
    );
  const files = readdirSync(dir)
    .filter((name) => /^\d{7}\.sav$/.test(name))
    .sort();
  if (!files.length) throw Error("No saved scenarios");
  const names = files.map((name) => name.replace(".sav", ".sha256"));
  if (mode === "record") newDirectory(baseline);
  else if (
    !Bun.deepEquals(
      names,
      readdirSync(baseline)
        .filter((name) => name.endsWith(".sha256"))
        .sort(),
    )
  )
    throw Error("Save list and baseline differ");
  const program = loadProgram(rom, "");
  if (index === 0) {
    const path = join(baseline, "lounge.txt");
    const actors = lounge(program, party);
    if (mode === "record") writeFileSync(path, actors, { mode: 0o600, flag: "wx" });
    else if (readFileSync(path, "utf8") !== actors) throw Error("Different lounge Ghost or inn guest");
  }
  const inputs: Input[] = [];
  const end = Number.parseInt(files.at(-1) ?? "", 10) + windowSize;
  for await (const input of referenceMovie(movie)) {
    inputs.push(input);
    if (inputs.length === end) break;
  }
  let misses = 0,
    ticks = 0,
    scenarios = 0;
  for (const [position, name] of files.entries()) {
    if (position % count !== index) continue;
    scenarios++;
    const at = Number.parseInt(name, 10);
    const path = join(baseline, names[position] ?? "");
    const expected = mode === "check" ? readFileSync(path, "utf8").trimEnd().split("\n") : undefined;
    const controls = inputs.slice(at, at + windowSize);
    if (controls.length !== Math.min(windowSize, 1313897 - at)) throw Error(`Missing controls after ${at}`);
    try {
      const result = scenario(program, readFileSync(join(dir, name)), controls, expected);
      if (!expected) writeFileSync(path, `${result.rows.join("\n")}\n`, { mode: 0o600, flag: "wx" });
      misses += result.misses;
      if (misses || program.missingArt) throw Error("Missing art");
      ticks += controls.length + 120;
    } catch (error) {
      throw new Error(`Original frame ${at}`, { cause: error });
    }
  }
  console.log({ mode, scenarios, ticks, misses });
}
