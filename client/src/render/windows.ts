/**
 * The game's windows over the world. In a wide picture the world goes on to the left and right, and the
 * windows (menus, lists, the gold) move right, to the edge, so that they cover less of it. The dialogue box
 * and what sits on it stay in the middle.
 *
 * The game draws some windows in 3D, as flat squares, and some in 2D; each kind is found in its own way.
 */
import { type FlatPicture, HEIGHT, HOW, ON_TOP, WIDTH } from "./flat.ts";
import { NO_CORNER, type Polygons } from "./geometry.ts";
import { meshBounds } from "./mesh.ts";
import { formatOf } from "./textures.ts";
import { Reach, reachOf } from "./wide.ts";

/** Windows are looked for in squares of 8 x 8 pixels. */
export const ACROSS = WIDTH / 8;
export const DOWN = HEIGHT / 8;
const CELLS = ACROSS * DOWN;

/** In pixels of the DS's screen; the right and bottom edges belong to it. */
export type Box = { left: number; top: number; right: number; bottom: number };

const nothing = (): Box => ({ left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });
const wide = (b: Box) => b.right - b.left;
const high = (b: Box) => b.bottom - b.top;
function include(box: Box, other: Box) {
  box.left = Math.min(box.left, other.left);
  box.top = Math.min(box.top, other.top);
  box.right = Math.max(box.right, other.right);
  box.bottom = Math.max(box.bottom, other.bottom);
}

/**
 * The depth the game draws its flat windows at: 4.0, as the DS keeps it (16 bits; a larger one is divided by 16
 * until it fits, so 1024.0 is the same).
 */
const isAtWindowDepth = (w: number) => w === 0x4000 || w === 0x40000 || w === 0x400000;

/** What the 3D picture is made of, as far as the layout cares. */
export type WorldParts = {
  /** The normal field's X button, drawn as a single 3D square. */
  menuButton?: number;
  /** For each polygon, 1 if it is part of a window that moves. */
  moves: Float32Array;
  /** The windows that move, where the game put them. */
  moved: Box[];
  /** Per cell, 1 where there is a scene (not windows), and how many those are. */
  field: Uint8Array;
  scene: number;
  /** A picture over the whole screen, or windows as large: a menu's own background. */
  isMenu: boolean;
  /** How many cells windows cover. */
  windows: number;
};

/** Finds the windows among the polygons. */
export function findWorldParts(polygons: Polygons): WorldParts {
  const parts: WorldParts = {
    moves: new Float32Array(polygons.count),
    moved: [],
    field: new Uint8Array(CELLS),
    scene: 0,
    isMenu: false,
    windows: 0,
  };
  const pieces: { polygon: number; box: Box; group: Box }[] = [];
  for (let i = 0; i < polygons.count; i++) {
    const mesh = polygons.meshes[i];
    const { box, isFlat } = mesh ? { box: meshBounds([mesh]), isFlat: false } : boxOf(polygons, i);
    if (!box) continue;
    if (!isFlat) {
      const [left, top] = [Math.max(0, box.left) >> 3, Math.max(0, box.top) >> 3];
      const [right, bottom] = [Math.min(255, box.right) >> 3, Math.min(191, box.bottom) >> 3];
      if (box.right < 0 || box.bottom < 0) continue;
      for (let y = top; y <= bottom; y++) parts.field.fill(1, y * ACROSS + left, y * ACROSS + right + 1);
    } else if (wide(box) >= 250 && high(box) >= 150) {
      if (formatOf(polygons.textures[i] ?? 0) !== 0) parts.isMenu = true;
    } else if (wide(box) <= 270 && !(wide(box) >= 250 && reachOf(polygons, i) === Reach.STRETCHED)) {
      if (box.left === 212 && box.right === 244 && Math.round(box.top) === 8 && Math.round(box.bottom) === 40)
        parts.menuButton = i;
      // (a stretched one is a strip of a fade or a sky, not a window)
      pieces.push({ polygon: i, box, group: { ...box } });
    }
  }
  for (const cell of parts.field) parts.scene += cell;

  // pieces that touch are one window
  for (let a = 0; a < pieces.length; a++) {
    const piece = pieces[a];
    for (let b = 0; piece && b < a; b++) {
      const other = pieces[b];
      if (!other || other.group === piece.group) continue;
      const [p, q] = [piece.box, other.box];
      if (p.left > q.right + 2 || q.left > p.right + 2 || p.top > q.bottom + 2 || q.top > p.bottom + 2)
        continue;
      const [kept, gone] = [other.group, piece.group];
      include(kept, gone);
      for (let c = 0; c <= a; c++) {
        const each = pieces[c];
        if (each?.group === gone) each.group = kept;
      }
    }
  }

  const groups = new Map<Box, Box>();
  for (const { box, group } of pieces) {
    const low = groups.get(group) ?? nothing();
    if (box.top >= 90) include(low, box);
    groups.set(group, low);
  }
  const isDialogue = (group: Box, low: Box) =>
    (wide(group) >= 224 && group.top >= 96) || (wide(low) >= 224 && low.top - group.top <= 60);
  const boxes = [...groups.keys()].filter((g) => wide(g) >= 224 && g.top >= 96);
  const moving = new Set<Box>();
  for (const [group, low] of groups) {
    const [w, h] = [wide(group), high(group)];
    parts.windows += ((w + 1) * (h + 1)) / 64;
    const isWhole = w >= 240 && h >= 150;
    if (isWhole) parts.isMenu = true;
    // a name or a Yes/No on the dialogue box
    const sitsOn = (box: Box) =>
      w <= 100 &&
      h <= 56 &&
      Math.abs(group.bottom - box.top + 5) <= 7 &&
      group.left >= box.left - 8 &&
      group.right <= box.right + 8;
    if (isWhole || w < 40 || h < 12 || isDialogue(group, low) || boxes.some(sitsOn)) continue;
    moving.add(group);
    parts.moved.push(group);
  }
  for (const { polygon, group } of pieces) {
    // a pointer or an arrow goes with the window beside it
    const isSmall = wide(group) < 40 || high(group) < 12;
    if (moving.has(group) || (isSmall && isBeside(group, parts.moved))) parts.moves[polygon] = 1;
  }
  return parts;
}

const isBeside = (small: Box, windows: readonly Box[]) =>
  windows.some(
    (w) =>
      small.right >= w.left - 24 &&
      small.left <= w.right + 8 &&
      small.bottom >= w.top &&
      small.top <= w.bottom,
  );

/** The pixels a polygon lies in, and whether it is a piece of a flat window: upright, at the windows' depth. */
function boxOf(polygons: Polygons, i: number): { box: Box; isFlat: boolean } {
  const { positions, corners, viewports, places } = polygons;
  const [left, top, width, height] = viewports[places[i] ?? 0] ?? [0, 0, 256, 192];
  const box = nothing();
  const n = corners[i * 4 + 3] === NO_CORNER ? 3 : 4;
  let isFlat = true;
  const add = (x: number, y: number, w: number) => {
    const at = { x: ((x + w) * width) / (2 * w) + left, y: ((w - y) * height) / (2 * w) + top };
    include(box, { left: at.x, right: at.x, top: at.y, bottom: at.y });
  };
  for (let k = 0; k < n; k++) {
    const a = (corners[i * 4 + k] ?? 0) * 4;
    const b = (corners[i * 4 + ((k + 1) % n)] ?? 0) * 4;
    const [x = 0, y = 0, w = 0] = [positions[a], positions[a + 1], positions[a + 3]];
    const [x2 = 0, y2 = 0, w2 = 0] = [positions[b], positions[b + 1], positions[b + 3]];
    if (w > 0) add(x, y, w);
    if (w > 0 !== w2 > 0) {
      // the edge goes behind the viewer: the part up to just before that
      const t = (w - 16) / (w - w2);
      add(x + (x2 - x) * t, y + (y2 - y) * t, 16);
    }
    if (!isAtWindowDepth(w) || (Math.abs(x - x2) > 64 && Math.abs(y - y2) > 85)) isFlat = false;
  }
  return { box, isFlat };
}

/** In `FlatParts.moves`: this cell's backgrounds move, its sprites do. */
export const MOVES = { BACKGROUNDS: 1, SPRITES: 2 } as const;

/** What the 2D over the world is made of. */
export type FlatParts = {
  moved: Box[];
  /** Per cell, which of its pixels move (see MOVES). */
  moves: Uint8Array;
  /** Cells outside the scene that aren't dark: a menu's own background. */
  background: number;
  /** How many cells windows cover. */
  windows: number;
};

/** Finds the windows in the 2D picture that has the 3D as one of its layers. */
export function findFlatParts(picture: FlatPicture, world: WorldParts): FlatParts {
  const parts: FlatParts = { moved: [], moves: new Uint8Array(CELLS), background: 0, windows: 0 };
  const groups = [new Uint8Array(CELLS), new Uint8Array(CELLS)] as const;
  let isAny = false;
  for (let cell = 0; cell < CELLS; cell++) {
    const from = (cell >> 5) * 8 * WIDTH + (cell & 31) * 8;
    const count = [0, 0];
    let bright = 0;
    for (let y = 0; y < 8; y++)
      for (let i = from + y * WIDTH; i < from + y * WIDTH + 8; i++) {
        const front = picture.front[i] ?? 0;
        const isWorld = ((front >>> 24) & 3) === HOW.WORLD;
        const colour = (isWorld ? (picture.back[i] ?? 0) : front) & 0x3f3f3f;
        // brighter than an eighth in some channel, and not the plain white of a screen that is off
        if (colour !== 0x3f3f3f && ((colour + 0x373737) & 0x404040) !== 0) bright++;
        if (isWorld) continue;
        const layer = (picture.layers[i] ?? 0) & 15;
        if (layer < 4) count[0] = (count[0] ?? 0) + 1;
        else if (layer === ON_TOP.SPRITE) count[1] = (count[1] ?? 0) + 1;
      }
    if (!world.field[cell] && bright >= 40) parts.background++;
    groups.forEach((group, g) => {
      if ((count[g] ?? 0) < 2) return;
      group[cell] = 1;
      isAny = true;
    });
  }
  if (!isAny) return parts;

  const bands = groups.map(dialogueRow);
  const lowest = Math.min(...bands);
  const tags: { group: number; cells: number[]; box: Box }[] = [];
  groups.forEach((group, g) => {
    const mark = g === 0 ? MOVES.BACKGROUNDS : MOVES.SPRITES;
    const band = bands[g] ?? DOWN;
    const isWhole = group.reduce((sum, c) => sum + c, 0) >= CELLS * 0.9;
    if (isWhole) return; // a fade, a card, the sepia of a memory
    for (let cell = band * ACROSS; cell < CELLS; cell++) parts.windows += group[cell] ?? 0;
    for (const { cells, box } of connected(group, band)) {
      const [w, h] = [wide(box) + 1, high(box) + 1];
      const isOnDialogue = lowest < DOWN && box.bottom >= lowest - 2 && w <= 12 && h <= 7;
      if (isOnDialogue || (w >= 30 && h <= 8 && box.top < lowest)) {
        tags.push({ group: g, cells, box });
        continue;
      }
      const isSmall = w <= 4 && h <= 3;
      const pixels = {
        left: box.left * 8,
        top: box.top * 8,
        right: box.right * 8 + 7,
        bottom: box.bottom * 8 + 7,
      };
      const beside = (left: number) =>
        cells.some((c) => {
          for (let x = Math.max(0, (c & 31) - left); x <= Math.min(31, (c & 31) + 1); x++)
            if ((parts.moves[(c & ~31) + x] ?? 0) & MOVES.BACKGROUNDS) return true;
          return false;
        });
      const isWindow = w >= 5 && (h >= 2 || w >= 8) && (g === 0 || hasFrame(picture, box));
      const goesAlong = (isSmall && isBeside(pixels, world.moved)) || (g === 1 && beside(isSmall ? 3 : 1));
      if (!isWindow && !goesAlong) continue;
      parts.windows += cells.length;
      if (isWindow) parts.moved.push(pixels);
      for (const c of cells) parts.moves[c] = (parts.moves[c] ?? 0) | mark;
    }
  });
  // something on the dialogue box that a window beside it would now cover moves too
  for (const { group, cells, box } of tags) {
    let isCovered = false;
    for (let y = box.top; y <= box.bottom; y++)
      for (let x = Math.max(0, box.left - 6); x < box.left; x++)
        isCovered ||= parts.moves[y * ACROSS + x] !== 0;
    if (!isCovered) continue;
    for (const c of cells)
      parts.moves[c] = (parts.moves[c] ?? 0) | (group === 0 ? MOVES.BACKGROUNDS : MOVES.SPRITES);
  }
  return parts;
}

/** The top row of a dialogue box: from edge to edge, at the bottom, three rows or more. DOWN if there is none. */
function dialogueRow(cells: Uint8Array): number {
  let [top, bottom] = [DOWN, -1];
  for (let y = DOWN - 1; y >= 0; y--) {
    const row = cells.subarray(y * ACROSS, (y + 1) * ACROSS);
    const isWide = row[1] && row[30] && row.reduce((sum, c) => sum + c, 0) >= 26;
    if (isWide) {
      top = y;
      if (bottom < 0) bottom = y;
    } else if (bottom >= 0) break;
  }
  if (bottom < 0 || top < 12 || bottom - top < 2) return DOWN;
  // not if it goes on above: then it is a large window
  let [run, longest] = [0, 0];
  for (let x = 0; x < ACROSS; x++) {
    run = cells[(top - 1) * ACROSS + x] ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest <= 12 ? top : DOWN;
}

/** The cells above `end` in pieces that hang together. */
function connected(group: Uint8Array, end: number) {
  const seen = new Uint8Array(CELLS);
  const out: { cells: number[]; box: Box }[] = [];
  for (let start = 0; start < end * ACROSS; start++) {
    if (!group[start] || seen[start]) continue;
    const cells = [start];
    const box = nothing();
    seen[start] = 1;
    for (const cell of cells) {
      const [x, y] = [cell & 31, cell >> 5];
      include(box, { left: x, right: x, top: y, bottom: y });
      const next = [x > 0 ? cell - 1 : -1, x < 31 ? cell + 1 : -1, cell - ACROSS, cell + ACROSS];
      for (const n of next) {
        if (n < 0 || n >= end * ACROSS || !group[n] || seen[n]) continue;
        seen[n] = 1;
        cells.push(n);
      }
    }
    out.push({ cells, box });
  }
  return out;
}

/** Whether sprites draw a white line across the top of these cells, as around a window. */
function hasFrame(picture: FlatPicture, box: Box): boolean {
  const across = wide(box) * 8 + 8;
  for (let y = box.top * 8; y < Math.min(HEIGHT, box.top * 8 + 12); y++) {
    let white = 0;
    for (let i = y * WIDTH + box.left * 8; i < y * WIDTH + box.left * 8 + across; i++) {
      const c = picture.front[i] ?? 0;
      const isWhite = (c & 63) >= 52 && ((c >> 8) & 63) >= 52 && ((c >> 16) & 63) >= 52;
      if (isWhite && ((picture.layers[i] ?? 0) & 15) === ON_TOP.SPRITE) white++;
    }
    if (white >= across * 0.6) return true;
  }
  return false;
}
