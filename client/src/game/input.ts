import { touchMode, touchPad } from "./touch";

/** Bit positions in the input message. Match BUTTONS in server/src/console.ts. */
export const DS_BIT = {
  a: 0,
  b: 1,
  select: 2,
  start: 3,
  right: 4,
  left: 5,
  up: 6,
  down: 7,
  r: 8,
  l: 9,
  x: 10,
  y: 11,
} as const;
export type DsButton = keyof typeof DS_BIT;

/**
 * Which keys (KeyboardEvent.code, so by position on any layout) and which
 * controller button (the Gamepad API's standard mapping: 0 bottom, 1 right,
 * 2 left, 3 top, 4/5 shoulders, 8 View, 9 Menu, 12-15 D-pad) press each DS
 * button. Like PC games rather than the DS: WASD walks, the bottom button
 * confirms. START and SELECT do nothing in DQIX, so no key has them.
 */
export const BINDINGS: Record<DsButton, { keys: string[]; pad: number }> = {
  up: { keys: ["KeyW", "ArrowUp"], pad: 12 },
  left: { keys: ["KeyA", "ArrowLeft"], pad: 14 },
  down: { keys: ["KeyS", "ArrowDown"], pad: 13 },
  right: { keys: ["KeyD", "ArrowRight"], pad: 15 },
  a: { keys: ["Enter", "Space", "KeyF"], pad: 0 },
  b: { keys: ["Backspace", "Escape"], pad: 1 },
  x: { keys: ["Tab"], pad: 3 },
  y: { keys: ["KeyM"], pad: 2 },
  l: { keys: ["KeyQ"], pad: 4 },
  r: { keys: ["KeyE"], pad: 5 },
  start: { keys: [], pad: 9 },
  select: { keys: [], pad: 8 },
};

const KEY_BIT = new Map(
  Object.entries(BINDINGS).flatMap(([b, { keys }]) => keys.map((k) => [k, DS_BIT[b as DsButton]] as const)),
);

/**
 * A key tapped faster than this still counts as held this long (3 DS frames):
 * a tap can fall between two frames, and the game's menus look at the
 * buttons only every other frame.
 */
const MIN_PRESS_MS = 50;

export function controller() {
  return navigator.getGamepads?.().find((p) => p?.connected && p.mapping === "standard");
}

/** A stick axis (-1..1) in the engine's units (-32767..32767, SDL's). */
const axis = (v: number | undefined) => Math.round((v ?? 0) * 32767);
/** Whichever of two sticks' axes is pushed further (the controller's or the touch stick). */
const further = (a: number, b: number) => (Math.abs(a) >= Math.abs(b) ? a : b);

/**
 * Tracks the DS buttons held on the keyboard, the first controller with the
 * standard mapping (any other reports its buttons and axes in its own order)
 * and the touch controls (touch.ts), and the sticks of both. Keys typed into
 * a text field (chat) are ignored, and so are browser shortcuts (Ctrl, Alt
 * or Cmd held), so typing never moves the Hero. Call `read` each frame (it
 * polls the controller); again later in the same frame is fine (a press
 * stays down MIN_PRESS_MS, so neither read misses it).
 */
export function trackKeys() {
  /** The bound keys down now, by KeyboardEvent.code (W and ↑ are both held, not just "up"). */
  const held = new Set<string>();
  /** When each DS button last went down, on the keyboard or the controller: a quick tap presses for MIN_PRESS_MS. */
  const downAt = new Map<number, number>();
  let padBefore = 0;
  const ignored = (e: KeyboardEvent) =>
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement;
  const down = (e: KeyboardEvent) => {
    const bit = KEY_BIT.get(e.code);
    if (bit === undefined) return;
    // A repeat never starts a press: Enter held after sending a chat line isn't Confirm.
    if (e.repeat || ignored(e)) {
      if (held.has(e.code)) e.preventDefault();
      return;
    }
    held.add(e.code);
    touchMode.set(false);
    downAt.set(bit, performance.now());
    e.preventDefault(); // Tab, Space, Backspace: the game's, not the page's
  };
  const up = (e: KeyboardEvent) => {
    if (e.key === "Meta")
      release(); // macOS sends no keyup for keys let go while Cmd is down
    else held.delete(e.code);
  };
  const release = () => {
    held.clear();
    downAt.clear();
  };
  addEventListener("keydown", down);
  addEventListener("keyup", up);
  addEventListener("blur", release);
  return {
    read() {
      const now = performance.now();
      const pad = controller();
      let padKeys = 0;
      if (pad)
        for (const [b, { pad: i }] of Object.entries(BINDINGS))
          if (pad.buttons[i]?.pressed) padKeys |= 1 << DS_BIT[b as DsButton];
      if (padKeys & ~padBefore) touchMode.set(false);
      const touch = touchPad.read();
      for (let bit = 0; bit < 12; bit++)
        if (((padKeys & ~padBefore) | touch.pressed) & (1 << bit)) downAt.set(bit, now);
      padBefore = padKeys;
      let keys = padKeys | touch.held;
      for (const code of held) keys |= 1 << (KEY_BIT.get(code) ?? 0);
      for (const [bit, at] of downAt)
        if (now - at < MIN_PRESS_MS) keys |= 1 << bit;
        else downAt.delete(bit);
      return {
        keys,
        sticks: {
          lx: further(axis(pad?.axes[0]), touch.lx),
          ly: further(axis(pad?.axes[1]), touch.ly),
          rx: axis(pad?.axes[2]),
        },
      };
    },
    dispose() {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", release);
    },
  };
}

/** The button that opened a skip prompt stays consumed until released,
 * even when a new field replaces the scene while it is still down. */
export function openingKeys() {
  const mask = (1 << DS_BIT.x) | (1 << DS_BIT.start);
  let held = false;
  let consumed = false;
  return (buttons: number, offered: boolean) => {
    const down = !!(buttons & mask);
    const ask = offered && down && !held;
    held = down;
    consumed = down && (offered || consumed);
    return { ask, buttons: consumed ? buttons & ~mask : buttons };
  };
}
