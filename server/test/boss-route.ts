import { expect, setSystemTime, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { BUTTONS, loadProgram } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { hasAdventureLog, hasQuickSave, SLOT, summarize } from "../src/save.ts";
import { readVitals } from "../src/vitals.ts";
import { frameName } from "./library.ts";
import { bootTime, referenceMovie } from "./replay.ts";
import { comparePictures } from "./story.ts";

const { DQIX_ROM = "", DQIX_STORY_SAVES = "", DQIX_MOVIE_INPUT = "" } = process.env;
const { a, down, left, right, up } = BUTTONS;

type Session = Pick<Game, "console" | "frame" | "advance">;

export function resumeField(game: Session) {
  function hold(count: number, buttons = 0) {
    for (let i = 0; i < count; i++) game.advance({ buttons });
  }
  function press(...keys: number[]) {
    for (const key of keys) {
      hold(3, key);
      hold(15);
    }
  }
  const party = () => readVitals(game.console, true);
  const ready = () => !!game.console.game.party_ready(0);
  const progress = () => game.console.view.getUint32(0x020f33d8 + 0x5cbc, true);
  function confirmUntil(stage: string, done: () => boolean, maxTicks = 16000) {
    const limit = game.frame + maxTicks;
    while (!done()) {
      if (game.frame >= limit)
        throw Error(`${stage} stalled at server frame ${game.frame}, progress ${progress()}`);
      press(a);
    }
  }
  for (let i = 0; i < 2400 && !ready(); i++) hold(1, i % 24 < 4 ? a : 0);
  expect(ready()).toBe(true);
  // Quick Save restores the field before it accepts movement.
  hold(24);
  return { hold, press, party, ready, progress, confirmUntil };
}

export type Route = {
  frame: number;
  // Wait after the field settles. Even a short delay can change encounter rolls.
  delay?: number;
  walk: number;
  approach?: (keys: ReturnType<typeof resumeField>) => void;
  map: number;
  monster: number;
  previousDefeats?: number;
  useHerb?: boolean;
  next?: Pick<Route, "monster" | "command" | "delay" | "approach" | "useHerb">;
  aftermathTicks?: number;
  command: (active: number, hp: number, mp: number, round: number) => number[];
  after: number;
  logAt?: number;
  progress: number;
};

// This party's three mages have the same spell list. Each member's menu
// remembers the chosen spell, so navigate only on the first round.
export const castSpells: Route["command"] = (active, _, mp, round) => {
  if (mp < 3) return [a];
  if (round > 1) return [down, a, a];
  return active === 0 ? [down, a, down, a] : [down, a, down, down, a];
};

const fources = {
  fire: [],
  frost: [down],
  gale: [down, down],
  funereal: [up],
  life: [right],
};

// After training, the two Armamentalists support the Gladiator in slot two.
// These moves start from the default cursors after loading a Quick Save.
export function falconStrike(fource: keyof typeof fources = "life"): Route["command"] {
  return (active, _, mp, round) => {
    if (round === 1) {
      if (active === 0) return [right, a, right, up, a, a]; // Egg On
      if (active === 1) return [right, a, right, down, a]; // Psyche Up
      if (active === 2) return [right, a, ...fources[fource], a, down, a];
    } else if (round === 2) {
      if (active === 0 || active === 2) return [down, a, down, a]; // Sap
      if (active === 1) return [right, a, a]; // Psyche Up again
    } else if (round === 3) {
      if (active === 0) return [right, a, a, a]; // Egg On
      if (active === 1 && mp >= 2) return [right, a, left, down, down, a]; // Falcon Slash
    }
    return [a];
  };
}

export async function fight(game: Session, name: string, route: Route) {
  const keys = resumeField(game);
  const { ready, party, hold, press, progress, confirmUntil } = keys;
  hold(route.delay ?? 0);
  if (route.walk) await walk(game, route.frame, route.walk);

  // Adapt the remaining controls to the server's dialogue and turn timing.
  route.approach?.(keys);
  let usedHerb = false;
  for (const stage of route.next ? [route, route.next] : [route]) {
    if (stage === route.next) {
      hold(stage.delay ?? 0);
      stage.approach?.(keys);
    }
    confirmUntil("approach", () => !!party()?.battle);
    expect(game.console.view.getUint16(0x020fb3f0, true)).toBe(route.map);
    const start = game.frame;
    let round = 0;
    let previous = 4;
    for (;;) {
      const status = party();
      if (!status) throw Error(`Missing battle status at server frame ${game.frame}`);
      if (status.members.every((m) => m.hp === 0))
        throw Error(
          `${name} (monster ${stage.monster}) party defeated on round ${round} at server frame ${game.frame}`,
        );
      if (!status.battle) break;
      if (game.frame - start > 24000) throw Error(`${name} stalled on round ${round}`);
      const member = status.members[status.active];
      // The first panel briefly expands during the entrance animation.
      if (!member || game.frame - start < 50) {
        press(a);
        continue;
      }
      hold(10);
      // When selection wraps, confirm Fight before choosing individual commands.
      if (status.active <= previous) {
        press(a);
        round++;
      }
      previous = status.active;
      // In the late-game saves the Hero has one medicinal herb in slot two.
      // None of these four vocations knows a healing spell.
      if (stage.useHerb && !usedHerb && status.active === 0 && member.hp <= 0.45 * member.hpMax) {
        press(right, down, a, down, a, a);
        usedHerb = true;
      } else press(...stage.command(status.active, member.hp, member.mp, round));
    }
    expect(round).toBeGreaterThan(1);
  }
  confirmUntil("aftermath", () => ready() && progress() === route.progress, route.aftermathTicks);
}

// Use one unmodified movie row per tick for the initial walk.
export async function walk(game: Session, start: number, count: number) {
  let frame = 0;
  for await (const input of referenceMovie(DQIX_MOVIE_INPUT)) {
    if (++frame <= start) continue;
    game.advance(input);
    if (frame === start + count) return;
  }
  throw Error("Incomplete walk");
}

// Losing can also advance the story. Check the same defeat count as readCollection.
export function victory(before: Uint8Array, after: Uint8Array, monster: number, previous = 0) {
  const defeats = (s: Uint8Array) => Buffer.from(s).readUInt32LE(SLOT + 13784 + 4 * monster) & 0x3ff;
  expect(defeats(before)).toBe(previous);
  expect(defeats(after)).toBe(previous + 1);
}

export function boss(name: string, route: Route) {
  journey(
    `approach and defeat ${name}`,
    { frame: route.frame, map: route.after, progress: route.progress, logAt: route.logAt },
    (game) => fight(game, name, route),
    (before, after) => {
      victory(before, after, route.monster, route.previousDefeats);
      if (route.next) victory(before, after, route.next.monster);
    },
  );
}

export function journey(
  name: string,
  end: { frame: number; map: number; progress: number; logAt?: number | undefined },
  play: (game: Session) => Promise<void>,
  verify?: (before: Uint8Array, after: Uint8Array) => void,
) {
  const file = join(DQIX_STORY_SAVES, `${frameName(end.frame)}.sav`);
  test.skipIf(!DQIX_STORY_SAVES)(
    `${name} from original frame ${end.frame}`,
    async () => {
      const db = openDatabase(":memory:");
      try {
        setSystemTime(new Date(bootTime * 1000));
        const program = loadProgram(DQIX_ROM, "");
        const save = readFileSync(file);
        expect(hasQuickSave(save)).toBe(true);
        const accounts = new Accounts(db);
        const account = accounts.provision(save).id;
        const hero = accounts.list(account)[0];
        if (!hero) throw Error("Missing imported Hero");
        const game = await Game.open(db, program, hero.id, save);
        // Long battles can complete correctly while the encoder would disconnect
        // a real player. Compare tracked and full packets and play the models every tick.
        const viewers = comparePictures(program);
        const session: Session = {
          console: game.console,
          get frame() {
            return game.frame;
          },
          advance(input, guests) {
            const result = game.advance(input, guests);
            viewers.check(game.console, game.frame);
            return result;
          },
        };
        await play(session);
        // Each Hero has a different autosave phase. Give the server a retry after the field settles.
        const until = Math.max(3660, game.frame + 120);
        while (game.frame < until) session.advance({ buttons: 0 });
        expect(viewers.misses).toBe(0);
        const result = accounts.hero(account, hero.id)?.save;
        if (!result) throw Error("Missing autosave");
        expect(game.console.view.getUint16(0x020fb3f0, true)).toBe(end.map);
        expect(hasQuickSave(result)).toBe(end.logAt === undefined);
        if (end.logAt !== undefined) {
          // The mirrored Adventure Log records a different map ID from the resumed field.
          expect(hasAdventureLog(result)).toBe(true);
          expect(Buffer.compare(result.subarray(16, 28644), result.subarray(SLOT + 16, SLOT + 28644))).toBe(
            0,
          );
        }
        expect(summarize(result)?.map).toBe(end.logAt ?? end.map);
        verify?.(save, result);
        const resumed = await Game.open(db, program, hero.id, result);
        expect(resumed.frame).toBe(game.frame);
        expect(Buffer.compare(resumed.console.state(), game.console.state())).toBe(0);

        // A separate Hero must load the actual export, without a suspended game.
        const imported = accounts.create(account, result);
        if (!imported) throw Error("Could not import autosave");
        const copy = await Game.open(db, program, imported.id, result);
        const fresh = resumeField(copy);
        expect(copy.console.view.getUint16(0x020fb3f0, true)).toBe(end.map);
        expect(fresh.progress()).toBe(end.progress);
        expect(fresh.party()).toEqual(readVitals(game.console, true));
      } finally {
        setSystemTime();
        db.close();
      }
    },
    120000,
  );
}

// Cover the Gladiator with Whipping Boy, then reuse the menu cursor.
export const cover = (round: number) =>
  round === 1 ? [right, a, right, a, down, a] : [right, a, a, down, a];

// Training moved Egg On to the last page and unlocked Double Up.
// Raise the Gladiator's attack before building tension for Falcon Slash.
const finish = falconStrike();
export const doubleUp: Route["command"] = (active, hp, mp, round) => {
  if (round === 1) {
    if (active === 0) return [right, a, left, up, a, a]; // Egg On
    if (active === 1) return [right, a, right, up, a]; // Double Up
    if (active === 2) return [right, a, right, down, a, down, a]; // Gale Fource
  }
  if (round === 2) {
    if (active === 0) return [right, a, a, a]; // Egg On
    if (active === 1) return [right, a, up, up, a]; // Psyche Up
  }
  return finish(active, hp, mp, round);
};

// Strike on the second turn instead of spending it on Psyche Up. Keep
// building tension and lowering defence while the Gladiator attacks.
export const earlyStrike: Route["command"] = (active, hp, mp, round) => {
  if (round === 1) return doubleUp(active, hp, mp, round);
  if (active === 0) return [right, a, a, a]; // Egg On
  if (active === 1) return round === 2 ? [right, a, left, a] : [right, a, a]; // Falcon Slash
  if (active === 2) return round === 2 ? [down, a, down, a] : [down, a, a]; // Sap
  return [a];
};
