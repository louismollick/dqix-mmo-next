/**
 * Puts the DS's two screens on the one window. Most of the time the screen with the world fills it, wider
 * than on the DS, and the other one isn't shown: the page has its own map and party. Menus that use both
 * screens show them side by side over the darkened world; a battle's commands lie over the battle.
 *
 * Everything here is measured in the DS's pixels.
 */
import { type Movie, OVERLAY, type Scene } from "@dqix/wire/picture";
import { BRUSH, type FlatPicture, HEIGHT, HOW, WIDTH } from "./flat.ts";
import type { Polygons } from "./geometry.ts";
import { type FlatParts, findFlatParts, findWorldParts, type WorldParts } from "./windows.ts";

/** Each picture the layout can show parts of: the main chip's (with the world), the second's, the kept world. */
export type Source = "main" | "second" | "held";

export type Rect = { x: number; y: number; w: number; h: number };

/** A part of a picture, and where it goes. */
export type Piece = {
  from: Source;
  /** In the picture's own pixels, 0 to 256 across (less and more in a wide one) and 0 to 192 down. */
  part: Rect;
  to: Rect;
  /** How bright, 0 to 1. */
  light: number;
  /** How solid its colours are, 0 to 1; white lines and letters always are. */
  solid: number;
  /** Only the pixels where these backgrounds are (bits 0 to 3); 0 for all. */
  only: number;
};

/** What the window shows. */
export type Plan = {
  /** The whole layout's size; as large as fits in the window, black around it. */
  width: number;
  height: number;
  /** In the order they are drawn. */
  pieces: Piece[];
  /** What is added on each side of the world's 256 pixels. */
  side: number;
  /** The world was made for the DS's width: its sides stay black. */
  isNarrow: boolean;
  /** Which windows move right by `side`. */
  world: WorldParts;
  flat: FlatParts;
  movesWindows: boolean;
  /** The world as it is now has to be kept, to be shown behind pages later. */
  keepsWorld: boolean;
};

/** What the game shows, as far as the layout cares. */
export type Shown = {
  main: FlatPicture;
  second: FlatPicture;
  isMainOnTop: boolean;
  polygons: Polygons;
  scene: Scene;
  movie: Movie | null;
};

type Mode =
  /** The screen with the world fills the window. */
  | { name: "world" }
  /** Both screens side by side. */
  | { name: "pages" }
  /** One screen, or both on top of each other (movies made for that), black around them. */
  | { name: "single"; isTop: boolean }
  | { name: "stacked" };

/** Maps made only for the DS's width: the starry sky, the way up to the Observatory. */
const NARROW_MAPS = ["M01M12", "X01M01"];
/** The title's movie fades between its pictures: its screen stays, though the other one has something too. */
const TITLE_MOVIE = "TD_nouhin_DS_form.mods";

/** The background a battle's command windows are drawn on. */
const COMMANDS = 1 << 2;
const same = (a: Mode, b: Mode) =>
  a.name === b.name && (a.name !== "single" || b.name !== "single" || a.isTop === b.isTop);

/** Decides the layout, picture by picture. It takes a few to change its mind, so nothing flickers. */
export class Layout {
  private mode: Mode = { name: "world" };
  private candidate: Mode = { name: "world" };
  private seenFor = 0;
  /** For how many pictures a menu's own screen has been (more than 0) or not been (less) there. */
  private menuFor = 0;
  private isMenu = false;
  private fadingFrom = { level: 0, wasBlack: false, isIn: false };
  private held: { place: number; isBare: boolean; isThere: boolean } = {
    place: 0,
    isBare: false,
    isThere: false,
  };
  private pictures = 0;
  private commands: Rect | undefined;
  private notice: Rect | undefined;
  private parts: { world: WorldParts; flat: FlatParts; polygons: string; picture: number } | undefined;

  constructor(private readonly defaultSide = 0) {}

  /** Call once for each of the game's pictures. */
  update(shown: Shown, side = this.defaultSide): Plan {
    const { world, flat } = this.findParts(shown);
    this.pictures++;
    this.findMenu(world, flat, shown);
    const hasPanels = this.findBattle(shown);
    const wanted = this.follow(shown);
    const isWorld = this.mode.name === "world";
    const isNarrow = NARROW_MAPS.includes(shown.scene.map);
    const plan: Plan = {
      width: 256 + 2 * side,
      height: HEIGHT,
      pieces: [],
      side,
      isNarrow,
      world,
      flat,
      movesWindows: !(this.isMenu || hasPanels || this.mode.name === "pages" || isNarrow),
      keepsWorld: false,
    };

    if (this.held.place !== shown.scene.place)
      this.held = { place: shown.scene.place, isBare: false, isThere: false };
    if (!isWorld) this.held.isBare = false;
    else if (
      shown.scene.place !== 0 &&
      wanted?.name === "world" &&
      shown.main.hasWorld &&
      !isFading(shown) &&
      world.scene >= 384 &&
      visibleWorld(shown.main)
    ) {
      // rather without the game's windows: from before a menu opened. A few times a second is enough
      const { held } = this;
      const isBare = world.windows < 1 && flat.windows === 0;
      const isBetter = !held.isThere || (isBare && !held.isBare);
      if (isBetter || (this.pictures % 10 === 0 && isBare === held.isBare)) {
        plan.keepsWorld = true;
        this.held.isBare = isBare;
        this.held.isThere = true;
      }
    }
    this.place(plan, shown);
    return plan;
  }

  private findParts({ main, polygons }: Shown) {
    const key = `${polygons.version} ${main.hasWorld}`;
    if (this.parts?.polygons !== key || this.parts.picture !== main.version) {
      const isNew = this.parts?.polygons !== key;
      const world = isNew || !this.parts ? findWorldParts(polygons) : this.parts.world;
      const flat = main.hasWorld ? findFlatParts(main, world) : NO_PARTS;
      this.parts = { world, flat, polygons: key, picture: main.version };
    }
    return this.parts;
  }

  /** A menu with a screen of its own: a picture over the whole of it, or hardly any scene. */
  private findMenu(world: WorldParts, flat: FlatParts, { main }: Shown) {
    const isOne = main.hasWorld && (world.isMenu || (world.scene < 307 && flat.background >= 160));
    this.menuFor = isOne ? Math.max(1, this.menuFor + 1) : Math.min(-1, this.menuFor - 1);
    if (this.menuFor >= 2) this.isMenu = true;
    else if (this.menuFor <= -6 || (this.menuFor < 0 && world.scene >= 576)) this.isMenu = false;
  }

  /** Works out which way to show the game. Returns what it shows now, if that can be told. */
  private follow(shown: Shown): Mode | undefined {
    // Fades to black decide nothing: what was there stays. But coming back from black, the new picture
    // decides at once.
    const levels = [shown.main.fade, shown.second.fade].map((fade) => Math.max(0, -fade));
    const level = Math.max(...levels);
    const fading = this.fadingFrom;
    if (Math.min(...levels) >= 16) Object.assign(fading, { wasBlack: true, isIn: false });
    else if (level === 0 || level > fading.level) fading.wasBlack = fading.isIn = false;
    else if (level < fading.level && fading.wasBlack) fading.isIn = true;
    fading.level = level;
    // The field can come back a while before its map does, and with a map it can't be one of two pages.
    const isField = shown.main.hasWorld && shown.second.isMap && !this.isMenu;
    const isFast = isField ? fading.wasBlack && Math.min(...levels) <= 14 : fading.isIn && level <= 14;

    const wanted = isFading(shown) && !isFast ? undefined : this.want(shown);
    if (!wanted || same(wanted, this.mode)) {
      this.seenFor = 0;
      return wanted;
    }
    if (!same(wanted, this.candidate)) {
      this.candidate = wanted;
      this.seenFor = 0;
    }
    const needed = isFast || shown.movie || this.pictures === 1 ? 1 : wanted.name === "pages" ? 3 : 6;
    if (++this.seenFor >= needed) {
      this.mode = wanted;
      this.seenFor = 0;
    }
    return wanted;
  }

  private want(shown: Shown): Mode | undefined {
    const { main, second, isMainOnTop, scene, movie } = shown;
    if (movie) {
      const isTitle = movie.upper.endsWith(TITLE_MOVIE) || movie.lower.endsWith(TITLE_MOVIE);
      if (movie.upper && movie.lower && !isTitle) return { name: "stacked" };
      return { name: "single", isTop: movie.upper !== "" };
    }
    if (main.hasWorld) {
      if (scene.overlays.includes(OVERLAY.BATTLE)) return { name: "world" };
      const isOtherLit = isLit(second);
      if (this.isMenu) return isOtherLit ? { name: "pages" } : { name: "single", isTop: isMainOnTop };
      if (scene.overlays.includes(OVERLAY.CUTSCENE)) return { name: "world" };
      return isOtherLit && (isMainOnTop || !second.isMap) ? { name: "pages" } : { name: "world" };
    }
    const lit = [isLit(main), isLit(second)];
    if (!lit[0] && !lit[1]) return undefined;
    if (lit[0] && lit[1]) return { name: "pages" };
    return { name: "single", isTop: lit[0] === isMainOnTop };
  }

  /**
   * On the commands' screen of a battle: finds the windows of whoever chooses, or a notice after the battle.
   * Returns whether the party's panels are there.
   */
  private findBattle({ main, second, isMainOnTop, scene }: Shown): boolean {
    this.commands = this.notice = undefined;
    if (!main.hasWorld || !isMainOnTop || !scene.overlays.includes(OVERLAY.BATTLE)) return false;
    const { layers, brushes } = second;
    // The party's names and numbers are sprites. They stay up until the
    // last command window closes, even after the active member is cleared.
    const panels = !!scene.vitals?.battle && brushes.includes(BRUSH.SPRITE_TEXT);
    const commandLayer = (i: number) => (((layers[i] ?? 0) >> 4) & COMMANDS) !== 0;
    if (panels) this.commands = bounds(commandLayer);
    else {
      const box = bounds((i) => commandLayer(i) && brushes[i] === BRUSH.BORDER);
      if (box && box.w > 100 && box.h > 40) this.notice = box;
    }
    return panels;
  }

  /** Places the pieces. */
  private place(plan: Plan, shown: Shown) {
    const { side } = plan;
    const { mode } = this;
    const { pieces } = plan;
    const screens = (isTop: boolean): Source => (isTop === shown.isMainOnTop ? "main" : "second");
    const whole = { x: 0, y: 0, w: 256, h: 192 };
    const add = (from: Source, part: Rect, to: Rect, more: Partial<Piece> = {}) =>
      pieces.push({ from, part, to, light: 1, solid: 1, only: 0, ...more });
    const wideWorld = { x: -side, y: 0, w: plan.width, h: 192 };
    const window = { x: 0, y: 0, w: plan.width, h: 192 };

    if (mode.name === "single" || mode.name === "stacked") {
      plan.width = 256;
      if (mode.name === "single") add(screens(mode.isTop), whole, whole);
      else {
        plan.height = 384;
        add(screens(true), whole, whole);
        add(screens(false), whole, { ...whole, y: 192 });
      }
      return;
    }
    if (mode.name === "pages") {
      const black = Math.max(0, -shown.main.fade, -shown.second.fade) / 16;
      if (this.held.isThere) add("held", wideWorld, window, { light: 0.35 * (1 - black) });
      const scale = Math.min((plan.width - 12) / 512, 184 / 192);
      const [w, h] = [256 * scale, 192 * scale];
      const left = (plan.width - 2 * w - 4) / 2;
      add(screens(true), whole, { x: left, y: (192 - h) / 2, w, h });
      add(screens(false), whole, { x: left + w + 4, y: (192 - h) / 2, w, h });
      return;
    }
    if (shown.main.hasWorld) add("main", wideWorld, window);
    else add(screens(false), whole, { ...whole, x: side });
    for (const [part, most, solid, only] of [
      [this.notice, 1, 0.7, 0],
      [this.commands, 0.75, 0.85, COMMANDS],
    ] as const) {
      if (!part) continue;
      const scale = Math.min(most, 200 / part.w, 110 / part.h);
      const [w, h] = [part.w * scale, part.h * scale];
      const y = part === this.notice ? 6 : 192 - h - 2;
      add("second", part, { x: (plan.width - w) / 2, y, w, h }, { solid, only });
    }
  }
}

const NO_PARTS: FlatParts = { moved: [], moves: new Uint8Array(768), background: 0, windows: 0 };

const isFading = ({ main, second }: Shown) => main.fade !== 0 || second.fade !== 0;

// A full-screen page can fade over the scene several frames before
// its polygons disappear. Don't keep the page as its own backdrop.
function visibleWorld(main: FlatPicture) {
  for (let y = 16; y < HEIGHT; y += 32) {
    for (let x = 16; x < WIDTH; x += 32) {
      const how = (main.front[y * WIDTH + x] ?? 0) >>> 24;
      if (how & HOW.WORLD || (how & HOW.BLENDED && main.worldWeight === 16)) return true;
    }
  }
  return false;
}

/** Whether at least a hundredth of a 2D picture isn't black. */
function isLit(picture: FlatPicture): boolean {
  let lit = 0;
  let count = 0;
  const left = picture.fade < 0 ? 1 + picture.fade / 16 : 1;
  for (let i = 0; i < picture.front.length; i += 13, count++) {
    const pixel = picture.front[i] ?? 0;
    const c = (pixel >>> 24) & HOW.WORLD ? 0 : pixel;
    if (Math.max(c & 63, (c >> 8) & 63, (c >> 16) & 63) * left >= 4) lit++;
  }
  return lit >= count / 100;
}

/** The rectangle around the visible part of a layer. */
function bounds(is: (i: number) => boolean): Rect | undefined {
  let [left, right, top, bottom] = [WIDTH, -1, HEIGHT, -1];
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    if (!is(i)) continue;
    const x = i & 255;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, i >> 8);
    bottom = i >> 8;
  }
  return right >= 0 ? { x: left, y: top, w: right - left + 1, h: bottom - top + 1 } : undefined;
}
