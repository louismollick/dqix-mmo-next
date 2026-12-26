import { latin1 } from "@dqix/rom/rom";
import type { ArtIndex } from "@dqix/wire/art";
import { expandConfigs } from "@dqix/wire/hero";
import { DRAW_FROM_MEMORY, type Movie, type Picture, REGIONS, type Scene } from "@dqix/wire/picture";
import type { Shown } from "@dqix/wire/stream";
import type { Console } from "./console.ts";
import { fieldHero } from "./ghost.ts";
import { motion } from "./motion.ts";
import { readVitals } from "./vitals.ts";

/** Where the game keeps the numbers of the overlays loaded now: a byte for each place, above 0x3f for none. */
const OVERLAYS = 0x01ffd364;
/** The game's Zone3D: the place's number, and at 8 a pointer to its map, whose name starts at 5. */
const ZONE = 0x020fb3f0;

/** Copies what a game shows now, whole. */
export function takePicture(game: Console): Picture {
  const { memory, view } = game;
  const at = view.getUint32(game.game.gDrawn.value, true);
  const length = view.getUint32(at, true);
  const drawing = expandConfigs(new Uint32Array(memory.slice(at + 4, at + 4 + length * 4).buffer));
  const lists = new Map<number, Uint8Array>();
  for (let i = 0; i < drawing.length; i += 1 + ((drawing[i] ?? 0) >>> 8)) {
    if (((drawing[i] ?? 0) & 0xff) !== DRAW_FROM_MEMORY) continue;
    const from = drawing[i + 1] ?? 0;
    if (!lists.has(from)) lists.set(from, memory.slice(from, from + (drawing[i + 2] ?? 0)));
  }
  return {
    guestModels: game.guestModels,
    origins: [...game.origins.overlapping(0x05000000, 0x07000000)],
    memory: REGIONS.map(([from, size]) => memory.slice(from, from + size)),
    drawing,
    lists,
    scene: sceneOf(game),
    movie: movieOf(game),
  };
}

function sceneOf(console: Console): Scene {
  const { memory, view, game } = console;
  const vitals = readVitals(console);
  // A fresh connection inside dialogue has never seen the party panel.
  const hidden = !vitals && readVitals(console, true);
  const map = view.getUint32(ZONE + 8, true);
  return {
    vitals,
    ...(hidden && { dialogueNames: hidden.members.map((m) => m.name) }),
    english: view.getUint32(game.gInput.value + 28, true) === 1,
    overlays: [...memory.subarray(OVERLAYS, OVERLAYS + 6)].filter((id) => id < 0x40),
    map: map ? textAt(memory, map + 5, 7) : "",
    place: view.getUint16(ZONE, true),
  };
}

/** Reads the host's gMovie (game/host/host.h). */
function movieOf({ memory, view, game }: Console): Movie | null {
  const at = game.gMovie.value;
  const [upper, lower] = [textAt(memory, at, 0x50), textAt(memory, at + 0x50, 0x50)];
  if (!upper && !lower) return null;
  return {
    upper,
    lower,
    frame: view.getInt32(at + 0xa0, true),
    subtitle: {
      text: textAt(memory, at + 0xac, 0x200),
      visible: view.getInt32(at + 0xa8, true),
      isLower: view.getInt32(at + 0xa4, true) !== 0,
    },
  };
}

/** Text that ends with a 0. */
function textAt(memory: Uint8Array, at: number, most: number): string {
  const bytes = memory.subarray(at, at + most);
  const end = bytes.indexOf(0);
  return latin1(end < 0 ? bytes : bytes.subarray(0, end));
}

/** What the encoder compares with what a client has. `frame` counts the game's frames. */
export function shownBy(game: Console, frame: number, art?: ArtIndex): Shown {
  const { memory, view } = game;
  const at = view.getUint32(game.game.gDrawn.value, true);
  const scene = sceneOf(game);
  const hero = fieldHero(game, scene.vitals ?? null);
  if (hero) scene.hero = [hero.begin, hero.end];
  return {
    frame,
    // A multi-pass capture must expand the earlier configurations too.
    // Offer a local pose only for the usual single field submission.
    ...(hero &&
      hero.rawBegin === hero.begin &&
      art && { poseEnd: hero.rawEnd, pose: () => motion(game, art, hero.words) }),
    ...(game.video && { video: game.video }),
    guestModels: game.guestModels,
    origins: game.origins.ranges,
    memory,
    drawing: new Uint32Array(memory.buffer, at + 4, view.getUint32(at, true)),
    drawingNumber: view.getUint32(game.game.gDrawnCount.value, true),
    scene,
    movie: movieOf(game),
  };
}
