import { expect } from "bun:test";
import { BUTTONS } from "../src/console.ts";
import { boss, falconStrike, fight, journey, resumeField, victory, walk } from "./boss-route.ts";

const { a, down, left, right, up } = BUTTONS;

journey("reach the Gortress yard", { frame: 1005204, map: 5700, progress: 115 }, async (game) => {
  const { hold, party, progress, ready, confirmUntil } = resumeField(game);
  expect(party()?.members).toHaveLength(1);
  expect(progress()).toBe(114);
  // Cross the tunnel and wait for each stair transition before walking again.
  hold(28, right | up);
  hold(105);
  hold(66, right | up);
  hold(110);
  hold(50, down | right);
  confirmUntil("yard", () => progress() === 115 && ready());
});

for (const scene of [
  { name: "return to the cell for the night", frame: 1014874, walk: 114, map: 5701, progress: 116 },
  { name: "join the Gortress revolt alone", frame: 1018624, walk: 459, map: 5700, progress: 117 },
  {
    name: "leave the Gortress and return to the Observatory",
    frame: 1047946,
    walk: 132,
    map: 4509,
    progress: 123,
  },
]) {
  journey(scene.name, scene, async (game) => {
    const { progress, ready, confirmUntil } = resumeField(game);
    expect(progress()).toBe(scene.progress - 1);
    await walk(game, scene.frame, scene.walk);
    confirmUntil(scene.name, () => progress() === scene.progress && ready());
  });
}

const tower = { frame: 1029433, map: 5703, monster: 175, progress: 118 };
journey(
  "defeat the tower guard and turn off the barrier",
  tower,
  async (game) => {
    await fight(game, "lethal armour", {
      ...tower,
      walk: 224,
      approach({ party }) {
        expect(party()?.members).toHaveLength(4);
      },
      command: () => [a],
      after: tower.map,
      progress: 117,
    });
    // Clearing the tower alone doesn't advance the story. Operate the switch.
    const { hold, progress, ready, confirmUntil } = resumeField(game);
    hold(8);
    hold(24, left | down);
    hold(20, down);
    confirmUntil("tower switch", () => progress() === 118 && ready());
    // An autosave can land between the guard and the switch. Allow the
    // next one-minute interval to export the switch as well.
    hold(3600);
  },
  (before, after) => victory(before, after, tower.monster),
);

const finish = falconStrike();
boss("Goreham-Hogg", {
  frame: 1035213,
  walk: 250,
  map: 5704,
  monster: 269,
  command(active, hp, mp, round) {
    if (round === 1) {
      if (active === 0) return [right, a, left, up, a, a]; // Egg On
      if (active === 1) return [right, a, right, up, a]; // Double Up
      if (active === 2) return [right, a, right, up, a, down, a]; // Life Fource
    }
    if (round === 2) {
      if (active === 0) return [right, a, a, a]; // Egg On
      if (active === 1) return [right, a, up, up, a]; // Psyche Up
    }
    return finish(active, hp, mp, round);
  },
  after: 5704,
  progress: 120,
});
