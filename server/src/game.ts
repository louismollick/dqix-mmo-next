import type { Database } from "bun:sqlite";
import type { HeroCollection, TitleId } from "@dqix/wire/collection";
import type { Opening } from "@dqix/wire/messages";
import { packPicture, unpackPicture } from "@dqix/wire/picture";
import { readSnapshot, writeSnapshot } from "./checkpoint.ts";
import { readCollection, recordMaps } from "./collection.ts";
import { BUTTONS, Console, type Guest, type Input, type Language, type Program } from "./console.ts";
import { takePicture } from "./picture.ts";
import { hasAdventureLog, hasQuickSave, resumeSlot, SLOT, storable, summarize } from "./save.ts";
import { finishOpening, opening } from "./scene.ts";
import { shopWeek } from "./shop.ts";
import { readVitals } from "./vitals.ts";

export type GameRecord = {
  version: string;
  frame: number;
  checkpoint: number;
  held: string;
};
// A solo session may have been opened before this Hero joined a Visit.
// Frame alone cannot detect that change. Match the seat in the write itself.
const ownership = "hero=? AND frame=? AND (SELECT host FROM seats WHERE hero=games.hero) IS ?";

// Run before accepting connections. A Visit cannot replay with even one
// incompatible seat. Deleting a game also clears its journal and snapshots.
export function resetIncompatibleGames(db: Database, version: string) {
  const count = db.transaction(() => {
    const games = db
      .query<{ hero: string; host: string | null }, [string]>(`
      SELECT g.hero,s.host FROM games g LEFT JOIN seats s ON s.hero=g.hero
      WHERE g.version<>?1 OR s.host IN (
        SELECT host FROM seats JOIN games USING(hero) WHERE version<>?1
      )`)
      .all(version);
    const dissolve = db.query("DELETE FROM visits WHERE host=?");
    const discard = db.query("DELETE FROM games WHERE hero=?");
    const saves = db.query<{ save: Uint8Array | null; backup: Uint8Array | null }, [string]>(
      "SELECT save,backup FROM heroes WHERE id=?",
    );
    for (const { hero, host } of games) {
      const row = saves.get(hero);
      if (row && !(row.save && storable(row.save, null)) && (row.save || row.backup)) {
        const save = row.backup && storable(row.backup, null) ? row.backup : null;
        db.query("UPDATE heroes SET save=?,backup=NULL WHERE id=?").run(save, hero);
      }
      if (host) dissolve.run(host);
      discard.run(hero);
    }
    return games.length;
  })();
  if (count) console.info(`Game build changed. Reset ${count} Heroes to their last save or creation.`);
}

type Change = { frame: number; pressed: string };

/** Advance the title's first choice. Stop before any input can edit the Hero. */
async function boot(game: Console, pause: () => Promise<void>) {
  let menu = false;
  for (let i = 0; i < 2400; i++) {
    game.frame({ buttons: i % 24 < 4 ? BUTTONS.a : 0 });
    if (i % 32 === 0) await pause();
    if (i < 120) continue;
    if (game.memory[0x01ffd366] === 21) return; // character creation
    if (game.memory[0x02109da4] === 1) menu = true;
    else if (menu) return; // Continue accepted
  }
  throw new Error("title did not open a Hero");
}

/** A checkpoint plus the exact number of ticks for which each input was held.
 * Only committed frames may be shown. On a drop there are no more ticks.
 */
export class Game {
  frame = 0;
  #profile = "";
  readonly #phase: number;
  title: TitleId | null;
  #pressed = JSON.stringify({ buttons: 0 });
  #save: Uint8Array | null;

  private constructor(
    readonly db: Database,
    readonly console: Console,
    readonly hero: string,
    save: Uint8Array | null,
  ) {
    // Heroes started together would otherwise all compress their snapshots
    // and export their Quick Saves during the same tick. The ID is stable
    // across reconnects and independent of the game's random state.
    this.#phase = Number.parseInt(hero.slice(0, 6), 16) || 0;
    this.#save = save;
    this.title = (save && readCollection(save)?.titles[0]) ?? null;
  }

  get profile() {
    const member =
      this.db
        .query<HeroCollection["hero"], [string]>("SELECT name, level, vocation FROM profiles WHERE hero=?")
        .get(this.hero) ??
      (this.#save && summarize(this.#save));
    if (!member?.name) return undefined;
    const { name, level, vocation } = member;
    return { name, level, vocation };
  }

  get player() {
    const profile = this.profile;
    return profile && { id: this.hero, name: profile.name };
  }

  // A card shows the current Hero alongside progress from the last
  // committed save. Never expose a save location or a third party's name.
  card(own: boolean) {
    const hero = this.profile;
    if (!hero) return;
    const collection = this.#save && readCollection(this.#save);
    if (!own && collection) {
      const maps = {
        held: collection.maps.length,
        cleared: collection.maps.filter((m) => m.state === "cleared").length,
      };
      return { hero, collection: { ...collection, maps } };
    }
    return { hero, collection };
  }

  get hasLog() {
    return !!this.#save && hasAdventureLog(this.#save);
  }

  static async open(
    db: Database,
    program: Program,
    hero: string,
    save: Uint8Array | null,
    language: Language = 1,
    active = () => true,
  ) {
    // Let other players run during boot and replay. A newer connection owns this Hero immediately.
    const pause = async () => {
      await new Promise<void>((resolve) => setImmediate(resolve));
      if (!active()) throw new Error("cancelled");
    };
    if (db.query("SELECT 1 FROM seats WHERE hero=?").get(hero))
      throw new Error("Resume this Hero with its Visit");
    const record = db.query<GameRecord, [string]>("SELECT * FROM games WHERE hero=?").get(hero);
    if (record && record.version !== program.version) throw new Error("Incompatible game checkpoint");
    const game = new Console(program, {
      language,
      bootTime: Math.floor(Date.now() / 1000),
      ...(save && { save }),
    });
    const session = new Game(db, game, hero, save);
    if (!record) {
      await boot(game, pause);
      db.transaction(() => {
        db.query("INSERT INTO games VALUES (?,?,0,0,?)").run(hero, program.version, session.#pressed);
        session.#snapshot(game.state());
        // A carried-over book predates our list of exchanges. Remember
        // its guests before the player can dismiss one at the desk.
        const slot = save && resumeSlot(save);
        if (!save || slot === null) return;
        const remember = db.query("INSERT OR IGNORE INTO canvassed VALUES (?,?)");
        for (let i = 0; i < 30; i++) {
          const at = slot + 0x3f48 + i * 232;
          if ((save[at + 16] ?? 0) & 3) remember.run(hero, save.subarray(at + 20, at + 26));
        }
      })();
      return session;
    }
    game.restore(readSnapshot(db, hero));
    const replay = session.replay(record);
    for (let i = 0; i < replay.length; i++) {
      game.frame(replay.next());
      if (session.frame % 32 === 0) await pause();
    }
    return session;
  }

  /** Party.restore already put the group at a common checkpoint. */
  static linked(db: Database, player: Console, hero: string, save: Uint8Array | null) {
    return new Game(db, player, hero, save);
  }

  replay(record: GameRecord) {
    this.frame = record.checkpoint;
    this.#pressed = record.held;
    const changes = this.db
      .query<Change, [string]>("SELECT frame,pressed FROM inputs WHERE hero=? ORDER BY frame")
      .all(this.hero);
    let next = 0;
    let input: Input = JSON.parse(this.#pressed);
    return {
      length: record.frame - record.checkpoint,
      next: () => {
        this.frame++;
        const change = changes[next];
        if (change && change.frame === this.frame) {
          this.#pressed = change.pressed;
          input = JSON.parse(this.#pressed);
          next++;
        }
        return input;
      },
    };
  }

  #snapshot(state: Uint8Array) {
    writeSnapshot(this.db, this.hero, state);
    this.db.query("DELETE FROM inputs WHERE hero=?").run(this.hero);
  }

  checkpoint(state = this.console.state(), host: string | null = null): void {
    if (!this.db.inTransaction) {
      this.db.transaction(() => this.checkpoint(state, host))();
      return;
    }
    const result = this.db
      .query(`UPDATE games SET checkpoint=frame,held=? WHERE ${ownership}`)
      .run(this.#pressed, this.hero, this.frame, host);
    if (!result.changes) throw new Error("stale checkpoint");
    this.#snapshot(state);
  }

  background() {
    const row = this.db
      .query<{ picture: Uint8Array }, [string]>("SELECT picture FROM backgrounds WHERE hero=?")
      .get(this.hero);
    return row && unpackPicture(Bun.zstdDecompressSync(row.picture));
  }

  get skippable() {
    const stage = opening(this.console);
    // Only the two scenes around the opening battle must precede the first church save.
    if ((stage === "before" || stage === "after") && this.hasLog) return undefined;
    return stage;
  }

  async skip(stage: Opening, active: () => boolean) {
    if (this.skippable !== stage) return false;
    const frame = this.frame;
    const next = await finishOpening(this.console, stage, active);
    if (!next || !active() || frame !== this.frame) return false;
    // The entire jump is one committed action. A crash before this write
    // resumes the last visible frame, one afterwards resumes at the boundary.
    const state = next.state();
    const held = JSON.stringify({ buttons: 0 });
    this.db.transaction(() => {
      const row = this.db
        .query(`UPDATE games SET frame=frame+1, checkpoint=frame+1, held=? WHERE ${ownership}`)
        .run(held, this.hero, frame, null);
      if (!row.changes) throw new Error("stale scene");
      this.#snapshot(state);
    })();
    this.console.restore(state);
    this.frame++;
    this.#pressed = held;
    return true;
  }

  advance(input: Input, guests?: Iterable<Guest>) {
    let added: Uint8Array | undefined;
    if (guests && this.console.guestbook) {
      // Dismissing a guest at Erinn's desk must stick, even across a
      // restart. A second encounter mustn't earn another credit either.
      const seen = this.db.query("SELECT 1 FROM canvassed WHERE hero=? AND player=?");
      for (const guest of guests) {
        const id = guest.player.playerId;
        if (seen.get(this.hero, id)) continue;
        if (this.console.canvass(guest)) {
          added = id;
          break;
        }
      }
    }
    // Record the server calendar alongside held keys. A replay across Friday's
    // rollover must see the stock that was on offer when Sellma opened.
    input = { ...input, week: shopWeek() };
    const before = this.beforeFrame();
    this.console.frame(input);
    return this.db.transaction(() => {
      const firsts = this.record(input, before) ?? this.#autosave();
      if (added) this.db.query("INSERT INTO canvassed VALUES (?,?)").run(this.hero, added);
      // Guest cards come from other games and cannot be replayed from keys.
      // Take the first periodic snapshot 15–55 seconds into play, away
      // from boot and the first minute's export. Keep the 3600-tick period.
      if (added || this.frame % 3600 === 900 + (this.#phase % 2400)) this.checkpoint();
      return firsts;
    })();
  }

  // Only solo play comes through advance(). Retry once a second when due,
  // even if the player closed the tab or spent the last minute in a battle.
  #autosave() {
    if (this.frame < 60 || this.frame % 60 !== this.#phase % 60) return;
    if (this.#save) {
      const last = this.db
        .query<{ frame: number }, [string]>("SELECT frame FROM portable WHERE hero=?")
        .get(this.hero);
      if (this.frame - (last?.frame ?? 0) < 3600) return;
    }
    let save: Uint8Array | undefined;
    try {
      save = this.console.portable(this.#save);
    } catch {
      // A trap in the spare game must not keep the real one from
      // committing this frame. Database errors still abort the frame.
      console.warn("Quick Save export failed. Keeping the last download.");
      return;
    }
    if (save) return this.#store(save, true);
  }

  #store(save: Uint8Array, automatic: boolean) {
    // Recurring exports must not evict the last backup from a manual save.
    this.db
      .query(
        "UPDATE heroes SET backup=CASE WHEN ? THEN coalesce(backup,save) ELSE save END,save=?,updated=? WHERE id=?",
      )
      .run(Number(automatic), save, Date.now(), this.hero);
    this.db.query("INSERT OR REPLACE INTO portable VALUES (?,?)").run(this.hero, this.frame);
    this.#save = save.slice();
    this.title = readCollection(save)?.titles[0] ?? null;
    return recordMaps(this.db, this.hero, save);
  }

  beforeFrame() {
    // Both the overworld (0) and towns (3) hand control to the X menu (2)
    // before it paints. Submenus can replace both screens for arbitrarily long.
    const overlay = this.console.memory[0x01ffd364];
    const writes = this.console.saveWrites;
    return { overlay, writes, page: this.#innPage() };
  }

  // Erinn opens the guestbook in the field overlay. Unlike the X menu,
  // it fades in background layer 3 over the inn without loading new code.
  #innPage() {
    const { view } = this.console;
    const place = view.getUint16(0x020fb3f0, true);
    return place >= 50101 && place <= 50523 && !!(view.getUint16(0x04000000, true) & 0x800);
  }

  record(
    input: Input,
    { overlay, writes, page }: ReturnType<Game["beforeFrame"]>,
    host: string | null = null,
  ) {
    this.frame++;
    const pressed = JSON.stringify(input);
    const save = this.console.save;
    // The game writes a church log first and its mirror two frames later.
    // Both halves can have valid checksums during the gap.
    const newSave =
      this.console.saveWrites !== writes &&
      (!this.#save || Buffer.compare(save, this.#save) !== 0) &&
      storable(save, this.#save) &&
      (hasQuickSave(save) ||
        Buffer.compare(save.subarray(16, 28644), save.subarray(SLOT + 16, SLOT + 28644)) === 0);

    const result = this.db
      .query(`UPDATE games SET frame=? WHERE ${ownership}`)
      .run(this.frame, this.hero, this.frame - 1, host);
    if (!result.changes) throw new Error("stale game");
    if (pressed !== this.#pressed)
      this.db.query("INSERT INTO inputs VALUES (?,?,?)").run(this.hero, this.frame, pressed);
    const next = this.console.memory[0x01ffd364];
    const openedBook =
      overlay === 3 &&
      next === 3 &&
      !page &&
      this.#innPage() &&
      this.console.view.getUint32(0x04000050, true) === 0x10000158;
    const openedMenu = (overlay === 0 || overlay === 3) && next === 2;
    const returned = (next === 0 || next === 3) && overlay !== next;
    if (openedMenu || openedBook) {
      const picture = takePicture(this.console);
      this.db
        .query("INSERT OR REPLACE INTO backgrounds VALUES (?,?)")
        .run(this.hero, Bun.zstdCompressSync(packPicture(picture)));
    } else if (returned || (next === 3 && page && !this.#innPage())) {
      this.db.query("DELETE FROM backgrounds WHERE hero=?").run(this.hero);
    }
    // A new Hero has a name long before the first church save. Show
    // the most recent level and vocation even between portable saves.
    if (this.frame % 30 === 1 || newSave) {
      const member = readVitals(this.console)?.members.find((m) => m.hero);
      if (member) {
        const key = JSON.stringify([member.name, member.level, member.vocation]);
        if (key !== this.#profile || this.frame % 1800 === 1 || newSave) {
          this.db
            .query("INSERT OR REPLACE INTO profiles VALUES (?,?,?,?,?)")
            .run(this.hero, member.name, member.level, member.vocation, Date.now());
          this.#profile = key;
        }
      }
    }
    this.#pressed = pressed;
    if (newSave) return this.#store(save, false);
  }
}
