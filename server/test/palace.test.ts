import { expect } from "bun:test";
import { BUTTONS } from "../src/console.ts";
import {
  boss,
  doubleUp,
  earlyStrike,
  fight,
  journey,
  type Route,
  resumeField,
  victory,
  walk,
} from "./boss-route.ts";

const { a, down, left, right, up, x } = BUTTONS;

// Cover the Gladiator with Whipping Boy, then reuse the menu cursor.
const cover = (round: number) => (round === 1 ? [right, a, right, a, down, a] : [right, a, a, down, a]);

const life: Route["command"] = (active, hp, mp, round) => {
  if (active === 2 && round === 1) return [right, a, right, up, a, down, a]; // Life Fource
  return doubleUp(active, hp, mp, round);
};

journey(
  "approach and defeat Hootingham-Gore and both escorts",
  { frame: 1110064, map: 400, progress: 131 },
  async (game) => {
    // The later captures are in menus or map transitions. Skip shopping
    // and Zoom back to the start of the recorded walk across the overworld.
    const { press, confirmUntil, ready } = resumeField(game);
    press(x, right, a, a, a, left, up, a, a);
    confirmUntil("Zoom to the overworld", ready);
    await fight(game, "Hootingham-Gore", {
      frame: 1114638,
      walk: 1264,
      approach({ hold, confirmUntil, ready, progress }) {
        hold(32, up | left);
        confirmUntil("palace entrance", () => progress() === 129 && ready());
        hold(4);
        hold(110, up);
      },
      map: 400,
      monster: 270,
      useHerb: true,
      command(active, hp, mp, round) {
        // Whipping Boy protects the Gladiator. Sap and Falcon Slash
        // target the middle group first, then the remaining escorts.
        if (active === 3) return cover(round);
        if (active === 2 && round > 2) return [down, a, a, a];
        if (round > 3) return [right, a, a, a];
        const keys = life(active, hp, mp, round);
        if ((active === 2 && round === 2) || (active === 1 && round === 3)) keys.push(down, a);
        return keys;
      },
      after: 400,
      progress: 131,
    });
  },
  (before, after) => victory(before, after, 270),
);

boss("Goresby-Purrvis", {
  frame: 1133852,
  delay: 6,
  walk: 131,
  approach({ hold }) {
    hold(82, up);
  },
  map: 400,
  monster: 271,
  command(active, hp, mp, round) {
    if (active === 3) return cover(round);
    if (active === 2 && round >= 3) return [down, a, a];
    if (active === 1 && round > 3) return [right, a, a];
    if (active === 0 && round > 3) return [right, a, a, a];
    return life(active, hp, mp, round);
  },
  after: 400,
  progress: 133,
});

boss("both forms of King Godwyn", {
  frame: 1140995,
  walk: 90,
  approach({ hold, confirmUntil, ready, progress }) {
    confirmUntil("throne room", () => progress() === 134 && ready());
    hold(80);
    hold(96, up | left);
    hold(10, up);
    hold(70, up | right);
    hold(20, up);
  },
  map: 409,
  monster: 272,
  command(active, hp, mp, round) {
    return round === 1 ? life(active, hp, mp, round) : earlyStrike(active, hp, mp, round);
  },
  next: {
    monster: 273,
    delay: 6,
    useHerb: true,
    command(active, _hp, mp, round) {
      // The second fight keeps the first one's menu cursors.
      if (active === 0) return [right, a, a, a];
      if (active === 1) {
        if (round === 1) return [right, a, right, a]; // Double Up
        if (round === 2) return [right, a, left, a]; // Falcon Slash
        return mp >= 2 ? [right, a, a] : [a];
      }
      if (active === 2) return round === 1 ? [right, a, a, down, a] : [down, a, a];
      return cover(round);
    },
  },
  after: 409,
  progress: 136,
});

journey("survive the scripted loss to Corvus", { frame: 1172926, map: 4507, progress: 138 }, async (game) => {
  const { hold, confirmUntil, ready, party, progress } = resumeField(game);
  const map = () => game.console.view.getUint16(0x020fb3f0, true);
  const heroHP = () => party()?.members.find((member) => member.hero)?.hp;

  // Reloading puts a roaming encounter on the recorded path to the door.
  await walk(game, 1172926, 390);
  confirmUntil("corridor encounter", ready);
  hold(28, down | right);
  hold(96, right);
  hold(30, up | right);
  hold(40, up);
  confirmUntil("open the door", ready);
  hold(50, up);
  confirmUntil("enter the chamber", ready);
  hold(78, up);

  confirmUntil("meet Corvus", () => !!party()?.battle);
  expect(map()).toBe(8706);
  expect(heroHP()).toBeGreaterThan(1);
  confirmUntil("scripted defeat", () => party()?.battle === false);
  expect(heroHP()).toBe(1);
  // The intervening cinematic returns to the chamber before the chapter changes.
  confirmUntil("cinematic", () => map() === 2211);
  confirmUntil("new chapter", () => progress() === 138 && ready(), 24000);
  expect(heroHP()).toBe(1);
});
