import type { Origin } from "./art.ts";
import type { Opening } from "./messages.ts";
import type { Binding } from "./textures.ts";
/**
 * What the game shows at one moment, in the terms the game itself draws in:
 * the memory of the DS's two 2D chips, its textures, and the commands for its
 * 3D chip. The server never turns it into pixels; the client does.
 */

import type { PartyVitals } from "./vitals.ts";

/** The pieces of the DS's memory that make a picture: [address, length]. */
export const REGIONS = [
  [0x04000000, 0x70], // the 2D chip of the main screen; at 0x60 the 3D chip's switches
  [0x04000240, 0x10], // what each bank of video memory is used for
  [0x04000304, 4], // which chip has which screen
  [0x04000330, 0x90], // the 3D chip's edge colours, clear colour, fog and toon table
  [0x04001000, 0x70], // the 2D chip of the second screen
  [0x05000000, 0x800], // palettes
  [0x06000000, 0x80000], // backgrounds, main
  [0x06200000, 0x20000], // backgrounds, second
  [0x06400000, 0x40000], // sprites, main
  [0x06600000, 0x20000], // sprites, second
  [0x06880000, 0x24000], // extended palettes, E to I
  [0x07000000, 0x800], // sprite lists
] as const;

/** Word capacity of one draw buffer, including the expanded browser copy. */
export const MAX_DRAWING = 0x20000;

/** Preserve the matrix slot and polygon state after the server tests a model. */
export const MODEL_BOUNDS = 0xf7;

/** How many words follow each command; the others are not commands. */
export const COMMAND_WORDS: Record<number, number> = {
  16: 1, 17: 0, 18: 1, 19: 1, 20: 1, 21: 0, 22: 16, 23: 12, 24: 16, 25: 12, 26: 9, 27: 3, 28: 3,
  32: 1, 33: 1, 34: 1, 35: 2, 36: 1, 37: 1, 38: 1, 39: 1, 40: 1, 41: 1, 42: 1, 43: 1,
  48: 1, 49: 1, 50: 1, 51: 1, 52: 32, 64: 1, 65: 0, 80: 1, 96: 1, 112: 3, 113: 2, 114: 1,
  [MODEL_BOUNDS]: 0,
}; // biome-ignore format: a table

/** Our own 3D command: draw the list of commands at an address, of so many bytes. */
export const DRAW_FROM_MEMORY = 0xf0;

/** What the game is doing, for the client to lay its two screens out on one. */
export type Scene = {
  /** Restored games keep their boot language even when the preference changes. */
  english?: boolean;
  skip?: Opening;
  /** Same order as the visible models, independent of the nearby roster. */
  ghosts?: string[];
  /** Command range for a field portrait. No image goes back to the server. */
  hero?: [begin: number, end: number];
  /** The parts of the program in memory (overlay numbers), such as BATTLE. */
  overlays: number[];
  /** The map's file name, such as "M01M12". */
  map: string;
  /** The place's number; 0 before a game is running (the title, a new game). */
  place: number;
  vitals?: PartyVitals | null;
  dialogueNames?: string[];
};

export const OVERLAY = { BATTLE: 0, CUTSCENE: 1, ALCHEMY: 6, KEYBOARD: 21 } as const;

/** A movie the client plays from its own ROM instead of the game's pictures. */
export type Movie = {
  /** The files of the two screens; "" where a screen goes on showing the game's picture. */
  upper: string;
  lower: string;
  frame: number;
  /** With how many of its characters are to be seen yet. */
  subtitle: { text: string; visible: number; isLower: boolean };
};

export type Picture = {
  /** By REGIONS' order. */
  memory: Uint8Array[];
  /** The 3D chip's commands: each a word (its number, from bit 8 how many words follow), then those. */
  drawing: Uint32Array;
  /** The command lists that DRAW_FROM_MEMORY names, by address. */
  lists: Map<number, Uint8Array>;
  scene: Scene;
  movie: Movie | null;
  bindings?: readonly Binding[];
  origins?: Origin[];
  guestModels?: readonly string[];
};

/** What comes before the bytes in a packed picture: all but the memory, whose sizes are known. */
type Contents = {
  drawing: number;
  lists: [address: number, length: number][];
  scene: Scene;
  movie: Movie | null;
  bindings?: readonly Binding[];
  origins?: Origin[];
  guestModels?: readonly string[];
};

const padded = (length: number) => (length + 3) & ~3;

/** A picture as bytes: [length of the JSON][JSON][memory][drawing][lists], each a multiple of 4 long. */
export function packPicture({
  memory,
  drawing,
  lists,
  scene,
  movie,
  bindings,
  origins,
  guestModels,
}: Picture): Uint8Array {
  const contents: Contents = {
    drawing: drawing.length,
    lists: [...lists].map(([address, list]) => [address, list.length]),
    scene,
    movie,
    ...(bindings && { bindings }),
    ...(origins && { origins }),
    ...(guestModels?.length && { guestModels }),
  };
  const json = new TextEncoder().encode(JSON.stringify(contents));
  const drawn = new Uint8Array(drawing.buffer, drawing.byteOffset, drawing.byteLength);
  const parts = [json, ...memory, drawn, ...lists.values()];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + padded(part.length), 4));
  new DataView(out.buffer).setUint32(0, json.length, true);
  let at = 4;
  for (const part of parts) {
    out.set(part, at);
    at += padded(part.length);
  }
  return out;
}

/** The picture `packPicture` made these bytes of. They must start at a multiple of 4 in their buffer. */
export function unpackPicture(bytes: Uint8Array): Picture {
  const length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const contents: Contents = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length)));
  let at = 4 + padded(length);
  const next = (size: number) => {
    const part = bytes.subarray(at, at + size);
    at += padded(size);
    return part;
  };
  const memory = REGIONS.map(([, size]) => next(size));
  const drawn = next(contents.drawing * 4);
  return {
    memory,
    drawing: new Uint32Array(drawn.buffer, drawn.byteOffset, contents.drawing),
    lists: new Map(contents.lists.map(([address, size]) => [address, next(size)])),
    scene: contents.scene,
    movie: contents.movie,
    ...(contents.bindings && { bindings: contents.bindings }),
    ...(contents.origins && { origins: contents.origins }),
    ...(contents.guestModels && { guestModels: contents.guestModels }),
  };
}
