import type { Database } from "bun:sqlite";
import { readSnapshot } from "./checkpoint.ts";
import type { Input, Program } from "./console.ts";
import { Game, type GameRecord } from "./game.ts";
import { Party } from "./party.ts";
import { SHOP_END, SHOP_ROWS, shopWeek } from "./shop.ts";

type Seat = GameRecord & { hero: string; slot: number; home: Uint8Array | null; save: Uint8Array | null };
const idle = { buttons: 0 };

export function hostOf(db: Database, hero: string) {
  return db.query<{ host: string }, [string]>("SELECT host FROM seats WHERE hero=?").get(hero)?.host;
}

/** All seats advance together. Disconnect only removes the source of a seat's input.
 * A failed write invalidates the entire in-memory group: reopen from the last commit. */
export class Visit {
  // A new audience for chat after each change of membership or server restart.
  room = crypto.randomUUID();
  #week = -1;
  #revision = "";
  readonly seats = new Map<number, Game>();
  private constructor(
    readonly host: Game,
    private readonly party: Party,
  ) {
    this.seats.set(0, host);
  }

  static start(host: Game, guest: Game) {
    if (host === guest || host.hero === guest.hero || !host.console.game.party_ready(0))
      throw new Error("Host is not ready");
    const party = new Party(host.console);
    const visit = new Visit(host, party);
    try {
      visit.join(guest);
    } catch (e) {
      if (party.players.size === 1) delete host.console.receiveParty;
      throw e;
    }
    return visit;
  }

  join(guest: Game) {
    if (guest.db !== this.host.db || hostOf(guest.db, guest.hero)) throw new Error("Hero already visiting");
    const starting = this.seats.size === 1;
    const slot = this.party.join(guest.console);
    if (starting) {
      this.#week = shopWeek();
      this.host.console.stockVisit(this.#week);
    }
    this.seats.set(slot, guest);
    this.room = crypto.randomUUID();
    this.host.db.transaction(() => this.save(slot))();
    return slot;
  }

  leave(slot: number) {
    const guest = this.seats.get(slot);
    if (!guest || !slot) throw new Error("No guest in this slot");
    this.party.leave(slot);
    this.seats.delete(slot);
    this.room = crypto.randomUUID();
    this.host.db.transaction(() => {
      this.host.db.query("DELETE FROM seats WHERE hero=?").run(guest.hero);
      this.save();
      guest.checkpoint();
    })();
    return guest;
  }

  canSuspend(absent: readonly number[]) {
    return this.party.canSuspend(absent);
  }

  suspend(absent: readonly number[]) {
    if (!this.party.suspend(absent)) return false;
    // This is a one-off decision outside the input journal. Save every
    // seat before advancing so a crash cannot lose or repeat the turn.
    this.host.db.transaction(() => this.save())();
    return true;
  }

  // Rollover is a group checkpoint, just like joining. Wait until no one
  // has an open menu or a pending purchase. Keep each guest's home shop.
  #restock() {
    const week = shopWeek();
    if (week <= this.#week) return false;
    for (const seat of this.seats.values()) if (!seat.console.game.party_field_ready()) return false;
    this.#week = week;
    const host = this.host.console;
    if (!host.stockVisit(week)) return false;
    const rows = host.memory.subarray(SHOP_ROWS, SHOP_END);
    for (const seat of this.seats.values()) if (seat !== this.host) seat.console.memory.set(rows, SHOP_ROWS);
    return true;
  }

  advance(inputs: readonly Input[]) {
    const changed = this.#restock();
    const before = Array.from(this.seats, ([slot, player]) => ({ slot, player, at: player.beforeFrame() }));
    this.party.frame(inputs);
    return this.host.db.transaction(() => {
      this.#checkRevision();
      const firsts = before.flatMap(
        ({ slot, player, at }) => player.record(inputs[slot] ?? idle, at, this.host.hero) ?? [],
      );
      if (!this.host.console.receiveParty) {
        this.host.db.query("DELETE FROM visits WHERE host=?").run(this.host.hero);
        this.host.checkpoint();
        this.seats.clear();
      } else if (changed || this.host.frame % 3600 === this.host.phase % 3600) this.save();
      return firsts;
    })();
  }

  // A membership edit or one-off decision changes the checkpoint without
  // advancing the frame. Check inside the same transaction as the write.
  #checkRevision() {
    const { db, hero } = this.host;
    if (!db.query("SELECT 1 FROM visits WHERE host=? AND rowid=?").get(hero, this.#revision))
      throw new Error("stale Visit");
  }

  private save(joining?: number) {
    const { db, hero } = this.host;
    const { records, lastGuest } = this.party.linkState();
    const starting = joining && this.seats.size === 2;
    // Rotate the revision without deleting seats. A guest's home stays
    // unchanged until departure and can be much larger than a frame delta.
    const row = db
      .query<{ revision: string }, [Uint8Array, number, string, ...string[]]>(
        (starting
          ? "INSERT INTO visits(rowid,records,departing,host) VALUES(random(),?,?,?)"
          : "UPDATE visits SET rowid=random(),records=?,departing=? WHERE host=? AND rowid=?") +
          " RETURNING CAST(rowid AS TEXT) AS revision",
      )
      .get(records, lastGuest, hero, ...(starting ? [] : [this.#revision]));
    if (!row) throw new Error("stale Visit");
    this.#revision = row.revision;
    if (joining) {
      const guest = this.seats.get(joining);
      if (!guest) throw new Error("Missing guest");
      const seat = db.query("INSERT INTO seats VALUES (?,?,?,?)");
      if (starting) seat.run(hero, hero, 0, null);
      seat.run(guest.hero, hero, joining, Bun.zstdCompressSync(this.party.home(guest.console), { level: 1 }));
    }
    for (const game of this.seats.values()) game.checkpoint(undefined, hero);
  }

  static async open(db: Database, program: Program, host: string) {
    const visit = db
      .query<{ records: Uint8Array; departing: number; revision: string }, [string]>(
        "SELECT records,departing,CAST(rowid AS TEXT) AS revision FROM visits WHERE host=?",
      )
      .get(host);
    if (!visit) throw new Error("No Visit");
    const members = db
      .query<Seat, [string]>(
        `SELECT s.slot,s.home,g.*,h.save FROM seats s JOIN games g ON g.hero=s.hero JOIN heroes h ON h.id=s.hero
       WHERE s.host=? ORDER BY s.rowid`,
      )
      .all(host);
    const leader = members[0];
    if (!leader || leader.hero !== host || leader.slot !== 0) throw new Error("No host");
    const frames = leader.frame - leader.checkpoint;
    for (const row of members) {
      if (row.version !== program.version || row.frame - row.checkpoint !== frames)
        throw new Error("Incompatible Visit checkpoint");
    }
    const party = Party.restore(program, {
      records: visit.records,
      lastGuest: visit.departing,
      host: readSnapshot(db, leader.hero),
      guests: members.slice(1).map(({ slot, hero, home }) => {
        if (!home) throw new Error("Missing home");
        return { slot, state: readSnapshot(db, hero), home: Bun.zstdDecompressSync(home) };
      }),
    });
    const games = members.map((row) => {
      const player = party.players.get(row.slot);
      if (!player) throw new Error("Missing Visit seat");
      const game = Game.linked(db, player, row.hero, row.save);
      return { game, slot: row.slot, replay: game.replay(row) };
    });
    const hostGame = games[0]?.game;
    if (!hostGame) throw new Error("Missing host");
    const group = new Visit(hostGame, party);
    group.#revision = visit.revision;
    for (const { slot, game } of games) group.seats.set(slot, game);
    for (let f = 0; f < frames; f++) {
      const inputs: Input[] = [];
      for (const { slot, replay } of games) inputs[slot] = replay.next();
      party.frame(inputs);
      if (f % 8 === 7) await new Promise<void>((resolve) => setImmediate(resolve));
    }
    return group;
  }
}
