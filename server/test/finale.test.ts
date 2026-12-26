import { expect } from "bun:test";
import { BUTTONS } from "../src/console.ts";
import { boss, cover, doubleUp, earlyStrike } from "./boss-route.ts";

const { a, b, left, right, down, up } = BUTTONS;

boss("Corvus", {
  frame: 1245309,
  delay: 48,
  walk: 0,
  approach({ hold, press, party }) {
    // Three members start below half health. Use the Hero's Yggdrasil dew
    // and dismiss each recovery message before approaching Corvus.
    press(BUTTONS.x, a, a, a, up, a, a);
    for (let i = 0; i < 5; i++) {
      hold(34);
      press(a);
    }
    press(BUTTONS.y, b, b, b);
    hold(45);
    expect(party()?.members.map((m) => m.hp)).toEqual([202, 202, 177, 191]);
    hold(64, up);
  },
  map: 4424,
  monster: 275,
  command(active, hp, mp, round) {
    if (round === 1 && active === 2) return [right, a, right, up, a, down, a]; // Funereal Fource
    // Cover the Gladiator while he builds tension for Falcon Slash.
    if (active === 3 && round <= 2) return cover(round);
    if (active === 2 && round > 2 && mp >= 4) return [down, a, a]; // Sap
    if (active === 1 && round > 3 && mp >= 2) return [right, a, a];
    if (active === 0 && round > 3) return [right, a, a, a];
    return doubleUp(active, hp, mp, round);
  },
  after: 4424,
  progress: 143,
});

boss("Barbarus and the final form of Corvus", {
  frame: 1255753,
  delay: 12,
  // The recorded menu inputs heal the party before the climb.
  walk: 403,
  approach({ press, hold, party }) {
    press(b, b, b);
    hold(45);
    expect(party()?.members.map((m) => m.hp)).toEqual([202, 202, 182, 191]);
    hold(245, up);
  },
  map: 4403,
  monster: 274,
  command(active, hp, mp, round) {
    if (round === 1 && active === 2) return [right, a, left, a, down, a]; // Life Fource
    return earlyStrike(active, hp, mp, round);
  },
  next: {
    monster: 276,
    useHerb: true,
    approach({ hold, ready, progress }) {
      // Let the field resume and release the results button before moving.
      for (let i = 0; i < 300 && !ready(); i++) hold(1);
      expect(ready()).toBe(true);
      hold(18);
      expect(progress()).toBe(145);
      hold(44, up);
    },
    // The party keeps its battle cursors and the Gladiator has a new skill page.
    command(active, _hp, mp, round) {
      if (active === 0) return [right, a, a, a];
      if (active === 1) {
        if (round === 1) return [right, a, left, a]; // Double Up
        if (round === 2) return [right, a, left, up, up, a]; // Psyche Up
        if (mp < 2) return [a];
        return round === 3 ? [right, a, left, down, a] : [right, a, a]; // Falcon Slash
      }
      if (active === 2) {
        if (round === 1) return [right, a, a, down, a];
        return mp >= 4 ? [down, a, a] : [a]; // Sap
      }
      if (round === 1) return [right, a, right, down, a, down, a]; // Whipping Boy
      return [right, a, a, down, a];
    },
  },
  // Follow the ending and credits all the way back to a controllable field.
  aftermathTicks: 56000,
  after: 20007,
  logAt: 109,
  progress: 147,
});
