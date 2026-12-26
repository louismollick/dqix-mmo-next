import type { Update } from "@dqix/wire/stream";
import { FlatPicture, HEIGHT, ON_TOP, WIDTH } from "../render/flat.ts";
import type { Plan } from "../render/layout.ts";
import { fit } from "../render/present.ts";
import type { Box } from "../render/windows.ts";

const pixels = ["front", "back", "bareFront", "bareBack", "order"] as const;
const layers = [...pixels, "layers", "brushes"] as const;
const X = 1024;
const B = 2;
const DIRECTIONS = [16, 32, 64, 128];

/** Only the regular English six-choice window. Don't guess at other layouts. */
function cursor(picture: FlatPicture, windows: Box[]) {
  const [panel, money] = windows;
  if (
    windows.length !== 2 ||
    !panel ||
    panel.left !== 8 ||
    panel.top !== 8 ||
    panel.right !== 159 ||
    panel.bottom !== 55 ||
    money?.top !== 168 ||
    money.bottom !== 183 ||
    money.right !== 247 ||
    ((picture.layers[0] ?? 0) & 15) !== ON_TOP.WORLD
  )
    return;
  // The animated arrow always covers the middle of its slot.
  let selected: number | undefined;
  for (let slot = 0; slot < 6; slot++) {
    if (((picture.layers[origin(slot) + 4 * WIDTH + 8] ?? 0) & 15) !== ON_TOP.SPRITE) continue;
    if (selected !== undefined) return;
    selected = slot;
  }
  return selected;
}

/** Top-left of the 16 by 9 arrow, before widening the display. */
const origin = (slot: number) => 4 + (slot >= 3 ? 62 : 0) + WIDTH * (14 + (slot % 3) * 14);

function copy(out: FlatPicture, menu: FlatPicture, rows: number) {
  out.hasWorld = true;
  out.worldPlace = menu.worldPlace;
  out.worldWeight = menu.worldWeight;
  out.letters = menu.letters.filter((letter) => letter.y < rows);
  for (const key of layers) {
    out[key].set(menu[key].subarray(0, rows * WIDTH));
    // At the top left the 3D world shows through. Use the same composition
    // everywhere outside the panel. Never cache the balance or any scenery.
    out[key].fill(menu[key][0] ?? 0, rows * WIDTH);
  }
}

/** Move only the cursor dots. The same empty strip in the adjacent row
 * supplies the exact panel border or transparent background underneath. */
function point(out: FlatPicture, menu: FlatPicture, from: number, to: number) {
  copy(out, menu, HEIGHT);
  const uncovered = origin(from % 3 === 2 ? from - 1 : from + 1);
  for (let y = 0; y < 9; y++) {
    for (let x = 0; x < 16; x++) {
      const i = y * WIDTH + x;
      const source = origin(from) + i;
      const target = origin(to) + i;
      if (((menu.layers[source] ?? 0) & 15) !== ON_TOP.SPRITE) continue;
      for (const key of pixels) {
        out[key][source] = menu[key][uncovered + i] ?? 0;
        out[key][target] = menu[key][source] ?? 0;
      }
      // The high bits identify backgrounds at this pixel, even under the arrow.
      out.layers[source] = ((menu.layers[source] ?? 0) & 0xf0) | ((menu.layers[uncovered + i] ?? 0) & 15);
      out.layers[target] = ((menu.layers[target] ?? 0) & 0xf0) | ON_TOP.SPRITE;
    }
  }
}

type Frame = Pick<Update, "frame" | "input" | "scene" | "movie">;
type Selection = {
  buttons: number;
  point: { x: number; y: number } | undefined;
  slot: number;
  until: number;
};

/** A field tap to the left of a shifted panel can map to the same DS
 * coordinates as a tap on it. Only replay the latter. */
export function panelTap(
  point: NonNullable<Selection["point"]>,
  hit: Selection["point"],
  plan: Pick<Plan, "width" | "height" | "side" | "movesWindows"> | undefined,
  { width, height }: { width: number; height: number },
) {
  if (!plan || !hit || hit.x < 8 || hit.x >= 160 || hit.y < 8 || hit.y >= 56) return false;
  const { zoom, x, y } = fit(plan, width, height);
  const left = plan.side * (plan.movesWindows ? 2 : 1);
  return (
    Math.floor((point.x * width - x) / zoom) === left + hit.x &&
    Math.floor((point.y * height - y) / zoom) === hit.y
  );
}

type Pending = {
  choice?: Selection | null;
  number: number;
  until: number;
  acknowledged?: number;
  release?: number;
  releasedAt?: number;
  matched?: boolean;
  slot: number | "open" | "close";
};

/** One connection. Show one button edge while it travels to the game.
 * Only the game can confirm a choice or decide what it does. */
export class FieldMenu {
  #field = false;
  #place = 0;
  #map = "";
  #version = 0;
  #panel: FlatPicture | undefined;
  #scratch: FlatPicture | undefined;
  #picture: FlatPicture | undefined;
  #slot: number | undefined;
  #pending: Pending | undefined;
  #root = false;
  #blocked = false;
  #next: Selection | undefined;

  /** A press belongs to the window the player saw. Keep one unambiguous
   * follow-up for the confirmed menu. Consume drags, chords, and rejected
   * gestures until release, even if the menu disappears in the meantime. */
  defer(buttons: number, point: Selection["point"]) {
    if (!buttons && !point) {
      this.#blocked = false;
      return false;
    }
    const p = this.#pending;
    if (!p || (p.slot === "open" && !this.#panel)) return this.#blocked;
    this.#blocked = true;
    const single = point ? !buttons : buttons === 1 || buttons === B || DIRECTIONS.includes(buttons);
    p.choice =
      single && p.slot !== "close" && p.choice === undefined
        ? { buttons, point, slot: p.slot === "open" ? 0 : p.slot, until: p.until }
        : null;
    return true;
  }

  take(now: number) {
    const next = this.#next;
    this.#next = undefined;
    if (next && now < next.until && next.slot === this.#slot) return { ...next, released: !this.#blocked };
  }

  get pending() {
    return !!this.#pending;
  }

  reset() {
    this.#field = this.#root = false;
    this.#panel = this.#pending = this.#slot = this.#picture = undefined;
    this.#scratch = this.#next = undefined;
  }

  input(buttons: number, number: number, now: number, pen: boolean) {
    if (pen || (buttons && buttons !== X && buttons !== B && !DIRECTIONS.includes(buttons))) {
      this.reset();
      return;
    }
    if (!buttons && this.#pending) this.#pending.release ??= number;
    if (!buttons || this.#pending) return;
    const edge = { number, until: now + 400 };
    if (buttons === X && this.#field) {
      this.#root = true;
      this.#pending = { ...edge, slot: "open" };
    } else if (this.#slot !== undefined && this.#picture && buttons !== X) {
      this.#scratch ??= new FlatPicture();
      const out = this.#scratch;
      out.version = --this.#version; // Game pictures have nonnegative versions.
      if (buttons === B) {
        copy(out, this.#picture, 0);
        this.#pending = { ...edge, slot: "close" };
      } else {
        const from = this.#slot;
        const slot =
          buttons < 64 ? (from + 3) % 6 : from - (from % 3) + ((from + (buttons === 64 ? 2 : 1)) % 3);
        point(out, this.#picture, from, slot);
        this.#pending = { ...edge, slot };
      }
    }
    return this.preview(now);
  }

  preview(now: number) {
    const pending = this.#pending;
    if (!pending) return;
    if (now >= pending.until) {
      this.reset();
      return;
    }
    if (pending.matched) return;
    return pending.slot === "open" ? this.#panel : this.#scratch;
  }

  show({ scene, input, frame, movie }: Frame, picture: FlatPicture, windows: Box[], hasButton: boolean) {
    if (scene.place !== this.#place || scene.map !== this.#map) this.reset();
    this.#place = scene.place;
    this.#map = scene.map;
    if (
      !frame ||
      movie ||
      !scene.english ||
      !scene.place ||
      scene.skip ||
      scene.vitals?.battle ||
      !picture.hasWorld ||
      picture.fade !== 0
    ) {
      this.reset();
      return;
    }
    const menu = scene.overlays[0] === 2;
    const previous = this.#slot;
    this.#field = !!scene.hero && hasButton && !menu && !windows.length;
    this.#slot = this.#root && menu ? cursor(picture, windows) : undefined;
    this.#picture = this.#slot === undefined ? undefined : picture;
    const p = this.#pending;
    // A repeat may move the cursor before our press arrives. A later
    // picture in the same batch can also undo a confirmed selection.
    if (previous !== this.#slot) {
      this.#next = undefined;
      if (p) {
        const expected = p.slot === "open" ? 0 : p.slot === "close" ? undefined : p.slot;
        if (input < p.number || expected !== this.#slot) return this.reset();
      }
    }
    if (p && input >= p.number) {
      p.acknowledged ??= frame;
      const age = frame - p.acknowledged;
      const limit = p.slot === "open" ? 10 : 5;
      // The game samples buttons every other tick. Opening also loads the
      // window before it draws it. Bound the wait even on a rejected press.
      if (p.release !== undefined && input >= p.release) p.releasedAt ??= frame;
      if (p.choice && p.choice.slot === this.#slot && (age <= limit || p.matched)) {
        // A held direction can repeat after the first cursor change. Wait
        // through two input samples after the server applies the release.
        if (typeof p.slot === "number" && (p.releasedAt === undefined || frame - p.releasedAt < 4)) {
          p.matched = true;
          return;
        }
        this.#next = p.choice;
      }
      if (p.slot === "open" && this.#slot === 0) {
        this.#panel ??= new FlatPicture();
        copy(this.#panel, picture, 56);
        this.#panel.version = --this.#version;
        this.#pending = undefined;
      } else if (p.slot === "close" && !windows.length) {
        this.#pending = undefined;
      } else if (p.slot === this.#slot || age >= limit) {
        this.#pending = undefined;
      }
    }
    if (this.#field && !this.#pending) this.#root = false;
    if (!this.#field && !this.#root) this.reset();
    if (windows.length && this.#slot === undefined) this.reset();
  }
}
