import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ArtReader } from "@dqix/wire/art";
import { DISPLAY_VERSION } from "@dqix/wire/messages";
import type { SocialAction, SocialEvent } from "@dqix/wire/social";
import { Decoder } from "@dqix/wire/stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { loadProgram, type Program } from "../src/console.ts";
import { Game } from "../src/game.ts";
import { parseMessage } from "../src/input.ts";
import { start } from "../src/main.ts";
import { hostOf } from "../src/visit.ts";

test("chat bounds and recipients cannot be forged", () => {
  const room = "map-1";
  const text = "😄".repeat(160);
  const parse = (data: unknown) => parseMessage(JSON.stringify(data));
  expect(parse({ type: "chat", room, text, from: "other" })).toEqual({ type: "chat", room, text });
  expect(parse({ type: "chat", room, text: `${text}!` })).toBeUndefined();
  expect(parse({ type: "chat", text, to: null })).toBeUndefined();
  expect(parse({ type: "chat", room, text: "\u202e \n" })).toBeUndefined();
  expect(parse({ type: "answer", id: crypto.randomUUID(), accept: 1 })).toBeUndefined();
});

const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;
function clients(p: Program, accounts: Accounts, origin: string) {
  async function provision(name: string) {
    const save = readFileSync(join(DQIX_PARTY_SAVES, `${name}.sav`));
    const { id, code } = accounts.provision(save);
    const hero = accounts.list(id)[0]?.id;
    if (!hero) throw new Error("Missing Hero");
    const game = await Game.open(accounts.db, p, hero, save);
    for (let i = 0; i < 2000 && !game.console.game.party_ready(0); i++)
      game.advance({ buttons: i % 60 < 4 ? 1 : 0 });
    expect(game.console.game.party_ready(0)).toBe(1);
    game.checkpoint();
    return { hero, cookie: `session=${accounts.signIn(code)}` };
  }
  function connect({ hero, cookie }: { hero: string; cookie: string }, compact = false) {
    const socket = new WebSocket(
      `${origin.replace("http", "ws")}/game?hero=${hero}&display=${DISPLAY_VERSION}${compact ? "&poses=1" : ""}`,
      {
        headers: { origin, cookie },
      },
    );
    socket.binaryType = "arraybuffer";
    const events: SocialEvent[] = [];
    const send = (m: SocialAction) => socket.send(JSON.stringify(m));
    socket.onopen = () => send({ type: "online" });
    const views: { frame: number; models: number; ids: string[]; pose: boolean }[] = [];
    const decoder = new Decoder(new ArtReader(p.rom));
    socket.onmessage = ({ data }) => {
      if (typeof data === "string") events.push(JSON.parse(data));
      else {
        const picture = decoder.decode(new Uint8Array(data));
        views.push({
          frame: picture.frame,
          models: picture.ghosts.length,
          ids: picture.scene.ghosts ?? [],
          pose: !!picture.ghosts[0]?.pose,
        });
      }
    };
    const closed = new Promise<void>((resolve) => {
      socket.onclose = () => resolve();
    });
    const wait = async (check: (e: SocialEvent) => boolean) => {
      for (let i = 0; i < 300; i++) {
        const match = events.findIndex(check);
        if (match >= 0) return events.splice(match, 1)[0];
        await Bun.sleep(20);
      }
      throw new Error(`Expected event, got ${JSON.stringify(events)}`);
    };
    return {
      views,
      closed,
      get frame() {
        return views.at(-1)?.frame ?? 0;
      },
      async expectGhosts(count: number) {
        const start = views.length;
        for (let i = 0; i < 120; i++) {
          if (views.length > start && views.at(-1)?.models === count) return;
          await Bun.sleep(20);
        }
        expect(views.slice(start).map((v) => v.models)).toContain(count);
      },
      events,
      send,
      wait,
      close: () => {
        socket.close();
        return closed;
      },
    };
  }
  return { connect, provision };
}

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "privacy and blocking remove both Heroes from every plain and compact view through reconnect",
  async () => {
    const site = mkdtempSync(join(tmpdir(), "visibility-"));
    mkdirSync(join(site, "assets"));
    const p = loadProgram(DQIX_ROM);
    const db = openDatabase(join(site, "db"));
    const accounts = new Accounts(db);
    const server = start(p, accounts, { port: 0, site });
    const { connect, provision } = clients(p, accounts, server.url.origin);
    try {
      const first = await provision("f0"),
        second = await provision("f2");
      // Tag committed ticks, not delivery time. An old picture can still be queued
      // when the setting changes. Only these two accounts exist in this database.
      db.exec(`CREATE TEMP TABLE hidden(hero, frame, PRIMARY KEY(hero,frame));
        CREATE TEMP TRIGGER mark_hidden AFTER UPDATE OF frame ON games
        WHEN EXISTS (SELECT 1 FROM privacy WHERE audience='nobody')
          OR EXISTS (SELECT 1 FROM protections WHERE mode='block')
        BEGIN INSERT INTO hidden VALUES (NEW.hero, NEW.frame); END;`);
      const hidden = db.query<{ frame: number }, [string]>(
        "SELECT frame FROM hidden WHERE hero=? ORDER BY frame",
      );
      for (const [left, right] of [
        [false, false],
        [true, true],
        [true, false],
      ] as const) {
        const pair = () => [connect(first, left), connect(second, right)] as const;
        const visible = async (sockets: ReturnType<typeof pair>) => {
          await Promise.all(
            sockets.map(async (s, i) => {
              const peer = i ? first : second;
              await s.wait((e) => e.type === "roster" && e.nearby.some((x) => x.id === peer.hero));
              await s.expectGhosts(1);
              expect(s.views.at(-1)?.ids).toEqual([peer.hero]);
              expect(s.views.at(-1)?.pose).toBe(i ? right : left);
            }),
          );
        };
        let playing = pair();
        await visible(playing);
        for (const block of [false, true]) {
          const change = (hide: boolean): SocialAction =>
            block
              ? { type: "protect", id: second.hero, mode: hide ? "block" : "allow" }
              : { type: "privacy", audience: hide ? "nobody" : "everyone" };
          db.exec("DELETE FROM hidden");
          for (const s of playing) s.events.length = 0;
          playing[0].send(change(true));
          const disappeared = async (sockets: ReturnType<typeof pair>) => {
            await Promise.all(
              sockets.map(async (s, i) => {
                const roster = await s.wait((e) => e.type === "roster");
                if (roster?.type !== "roster") throw new Error("Missing roster");
                // The person who blocked must still have their own unblock control.
                const { protections, ...publicRoster } = roster;
                expect(protections.map((x) => x.id)).toEqual(block && !i ? [second.hero] : []);
                expect(roster.nearby).toEqual([]);
                expect(JSON.stringify(publicRoster)).not.toContain(i ? first.hero : second.hero);
                await s.expectGhosts(0);
              }),
            );
          };
          await disappeared(playing);
          // Let the server close the old sockets so queued frames drain before the close.
          const fresh = pair();
          await Promise.all(playing.map((s) => s.closed));
          await disappeared(fresh);
          fresh[0].send(change(false));
          await visible(fresh);
          for (const i of [0, 1] as const) {
            const ticks = new Set(hidden.all(i ? second.hero : first.hero).map((row) => row.frame));
            const received: number[] = [];
            for (const s of [playing[i], fresh[i]]) {
              const restricted = s.views.filter((v) => !v.frame || ticks.has(v.frame));
              expect(restricted.some((v) => v.frame > 0)).toBe(true);
              expect(restricted.filter((v) => v.models || v.ids.length)).toEqual([]);
              received.push(...restricted.map((v) => v.frame).filter(Boolean));
              // Only the removal and restoration rosters consumed above are expected.
              expect(s.events.filter((e) => e.type === "roster")).toEqual([]);
            }
            expect(received).toEqual([...ticks]);
          }
          playing = fresh;
        }
        await Promise.all(playing.map((s) => s.close()));
      }
    } finally {
      await server.stop();
      db.close();
      rmSync(site, { recursive: true });
    }
  },
  35000,
);

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "chat, invitations, a Visit across socket loss and server restart, and inn privacy",
  async () => {
    const root = mkdtempSync(join(tmpdir(), "social-"));
    mkdirSync(join(root, "assets"));
    const path = join(root, "db");
    const p = loadProgram(DQIX_ROM);
    let db = openDatabase(path);
    let accounts = new Accounts(db);
    const serve = () => start(p, accounts, { port: 0, site: root, dictionaries: root });
    let server = serve();
    let { connect, provision } = clients(p, accounts, server.url.origin);
    try {
      const host = await provision("f0"),
        guest = await provision("1"),
        other = await provision("f2");
      await Bun.write(join(root, "0.zip"), "dictionary");
      const dictionary = (index: string, cookie = "") =>
        fetch(new URL(`/api/dictionaries/${index}`, server.url), { headers: { cookie } });
      expect((await dictionary("0")).status).toBe(401);
      expect(await (await dictionary("0", host.cookie)).text()).toBe("dictionary");
      for (const path of ["1", "4", "00", "db"])
        expect((await dictionary(path, host.cookie)).status).toBe(404);
      let a = connect(host),
        b = connect(guest);
      const c = connect(other);
      const local = await a.wait((e) => e.type === "roster" && e.nearby.some((m) => m.id === other.hero));
      await b.wait((e) => e.type === "roster");
      if (local?.type !== "roster") throw new Error("Missing map");
      await Promise.all([a.expectGhosts(1), c.expectGhosts(1), b.expectGhosts(0)]);
      const peer = local.nearby.find((m) => m.id === other.hero);
      if (!peer) throw Error("Missing peer");
      // The first profile refresh after reopening the game can overwrite a
      // synthetic level change before the next roster broadcast.
      const firstFrame = c.frame;
      for (let i = 0; i < 200 && c.frame < firstFrame + 30; i++) await Bun.sleep(20);
      expect(c.frame).toBeGreaterThanOrEqual(firstFrame + 30);
      const level = peer.level === 99 ? 98 : peer.level + 1;
      const update = db.query("UPDATE profiles SET level=? WHERE hero=?");
      update.run(level, other.hero);
      const refreshed = await a.wait((e) => e.type === "roster" && e.nearby.some((m) => m.level === level));
      if (refreshed?.type !== "roster") throw Error("Missing roster");
      expect(refreshed.nearby).toEqual([{ ...peer, level }]);
      update.run(peer.level, other.hero);
      c.send({ type: "inspect", id: host.hero });
      const card = await c.wait((e) => e.type === "card");
      if (card?.type !== "card" || !card.collection) throw new Error("Missing Hero card");
      expect(card.id).toBe(host.hero);
      expect(Object.keys(card.hero).sort()).toEqual(["level", "name", "vocation"]);
      expect(Object.keys(card.collection.maps).sort()).toEqual(["cleared", "held"]);
      expect(card.collection.maps).toMatchObject({ held: expect.any(Number), cleared: expect.any(Number) });
      expect(a.events.some((e) => e.type === "card")).toBe(false);
      // Knowing the id does not permit reading a Hero on a different map.
      b.send({ type: "inspect", id: host.hero });
      await b.wait((e) => e.type === "notice" && e.text.includes("unavailable"));
      expect(b.events.some((e) => e.type === "card")).toBe(false);
      c.send({ type: "privacy", audience: "nobody" });
      await c.wait((e) => e.type === "roster" && e.audience === "nobody");
      await Promise.all([a.expectGhosts(0), c.expectGhosts(0)]);
      a.send({ type: "inspect", id: other.hero });
      await a.wait((e) => e.type === "notice" && e.text.includes("unavailable"));
      expect(a.events.some((e) => e.type === "card")).toBe(false);
      c.send({ type: "inspect", id: other.hero });
      const own = await c.wait((e) => e.type === "card" && e.id === other.hero);
      expect(own?.type === "card" && Array.isArray(own.collection?.maps)).toBe(true);
      c.send({ type: "privacy", audience: "everyone" });
      await Promise.all([a.expectGhosts(1), c.expectGhosts(1)]);
      a.send({ type: "chat", room: local.room, text: "local" });
      await c.wait((e) => e.type === "line" && e.scope === "map" && e.from.id === host.hero);
      b.send({ type: "chat", text: "private", to: { id: host.hero } });
      await a.wait((e) => e.type === "line" && e.scope === "whisper" && e.from.id === guest.hero);
      expect(b.events.some((e) => e.type === "line" && e.scope === "map")).toBe(false);
      a.send({ type: "ask", kind: "invite", to: { id: guest.hero } });
      const ask = await b.wait((e) => e.type === "ask");
      if (ask?.type !== "ask") throw new Error("no invitation");
      c.send({ type: "answer", id: ask.id, accept: true });
      await c.wait((e) => e.type === "notice");
      expect(hostOf(db, guest.hero)).toBeUndefined();
      b.send({ type: "answer", id: ask.id, accept: true });
      const together = (e: SocialEvent) =>
        e.type === "roster" && e.visit.length === 2 && e.visit.every((m) => m.connected);
      const party = await b.wait(together);
      if (party?.type !== "roster") throw new Error("No Visit");
      await a.wait(together);
      expect(hostOf(db, guest.hero)).toBe(host.hero);
      b.send({ type: "chat", room: party.room, text: "visit" });
      await a.wait((e) => e.type === "line" && e.scope === "visit" && e.text === "visit");
      await a.close();
      await b.wait((e) => e.type === "roster" && e.visit[0]?.connected === false);
      expect(c.events.some((e) => e.type === "line")).toBe(false);
      const origin = server.url.origin;
      expect(
        (
          await fetch(`${origin}/api/heroes/${host.hero}`, {
            method: "DELETE",
            headers: { origin, cookie: host.cookie },
          })
        ).status,
      ).toBe(409);
      await c.close();
      // The absent host has no socket to close. A rollback in the guest's
      // write must discard both in-memory games before the next reconnect.
      const saved = db.query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?");
      const hostTick = saved.get(host.hero)?.frame,
        guestTick = saved.get(guest.hero)?.frame;
      if (!hostTick || !guestTick) throw Error("Missing Visit");
      db.exec(`CREATE TEMP TRIGGER fail_visit BEFORE UPDATE OF frame ON games WHEN OLD.hero='${guest.hero}'
        BEGIN SELECT RAISE(ROLLBACK,'Visit rolled back'); END;`);
      await b.closed;
      expect(b.frame).toBe(guestTick);
      expect(saved.get(host.hero)?.frame).toBe(hostTick);
      expect(saved.get(guest.hero)?.frame).toBe(guestTick);
      db.exec("DROP TRIGGER fail_visit");
      b = connect(guest);
      a = connect(host);
      await Promise.all([a.wait(together), b.wait(together)]);
      // Either socket can wake the Visit while the other is still connecting.
      expect(Math.min((a.views[0]?.frame ?? 0) - hostTick, (b.views[0]?.frame ?? 0) - guestTick)).toBe(1);
      const advanced = (saved.get(host.hero)?.frame ?? 0) - hostTick;
      expect(advanced).toBeGreaterThan(0);
      expect(saved.get(guest.hero)?.frame).toBe(guestTick + advanced);
      await Promise.all([a.close(), b.close()]);
      await server.stop();
      db.close();
      db = openDatabase(path);
      accounts = new Accounts(db);
      const frame = (hero: string) =>
        db.query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?").get(hero)?.frame ?? 0;
      const startA = frame(host.hero),
        startB = frame(guest.hero);
      server = serve();
      ({ connect, provision } = clients(p, accounts, server.url.origin));
      b = connect(guest);
      a = connect(host);
      const [after] = await Promise.all([a.wait(together), b.wait(together)]);
      if (after?.type !== "roster") throw new Error("No Visit");
      expect(after.room).not.toBe(party.room);
      expect(Math.min((a.views[0]?.frame ?? 0) - startA, (b.views[0]?.frame ?? 0) - startB)).toEqual(1);
      await b.wait((e) => e.type === "roster" && e.nearby.some((m) => m.id === host.hero));
      for (let i = 0; i < 300 && b.frame < startB + 230; i++) await Bun.sleep(25);
      // Two Heroes in one Visit already see each other through the game.
      expect(a.views.every((v) => v.models === 0)).toBe(true);
      expect(b.views.every((v) => v.models === 0)).toBe(true);
      b.send({ type: "leave" });
      b.send({ type: "chat", room: after.room, text: "late private message" });
      await b.wait((e) => e.type === "notice" && e.text.includes("wasn’t sent"));
      expect(b.events.some((e) => e.type === "line")).toBe(false);
      await b.wait((e) => e.type === "roster" && e.visit.length === 0);
      await a.wait((e) => e.type === "roster" && e.visit.length === 0);
      expect(hostOf(db, guest.hero)).toBeUndefined();
      expect(hostOf(db, host.hero)).toBeUndefined();
      await Promise.all([a.close(), b.close()]);

      // Meet at the inn with the audience closed before the second
      // socket connects. A one-way mute also stops both directions.
      const first = await provision("2"),
        second = await provision("3");
      const d = connect(first);
      await d.wait((e) => e.type === "roster");
      d.send({ type: "privacy", audience: "nobody" });
      await d.wait((e) => e.type === "roster" && e.audience === "nobody");
      const f = connect(second);
      await f.wait((e) => e.type === "roster");
      const exchanged = () => db.query("SELECT hero FROM canvassed").all().length;
      const secondOfPlay = async () => {
        const goal = f.frame + 65;
        for (let i = 0; i < 200 && f.frame < goal; i++) await Bun.sleep(25);
        expect(f.frame).toBeGreaterThanOrEqual(goal);
      };
      await secondOfPlay();
      expect(exchanged()).toBe(0);
      d.send({ type: "protect", id: second.hero, mode: "mute" });
      await d.wait((e) => e.type === "roster" && e.protections.some((x) => x.mode === "mute"));
      d.send({ type: "privacy", audience: "everyone" });
      await d.wait((e) => e.type === "roster" && e.nearby.some((x) => x.id === second.hero));
      await secondOfPlay();
      expect(exchanged()).toBe(0);
      d.send({ type: "protect", id: second.hero, mode: "allow" });
      await d.wait((e) => e.type === "roster" && e.audience === "everyone" && !e.protections.length);
      await secondOfPlay();
      expect(exchanged()).toBe(2);
      await Promise.all([d.close(), f.close()]);
    } finally {
      await server.stop();
      db.close();
      rmSync(root, { recursive: true });
    }
  },
  35000,
);

test.skipIf(!DQIX_ROM || !DQIX_PARTY_SAVES)(
  "a failed shared commit publishes no frames and both players recover from disk",
  async () => {
    const site = mkdtempSync(join(tmpdir(), "commit-"));
    mkdirSync(join(site, "assets"));
    const p = loadProgram(DQIX_ROM);
    const db = openDatabase(join(site, "db"));
    const accounts = new Accounts(db);
    const server = start(p, accounts, { port: 0, site });
    const { connect, provision } = clients(p, accounts, server.url.origin);
    try {
      const first = await provision("f0"),
        second = await provision("f2");
      const a = connect(first),
        b = connect(second);
      await Promise.all([a.expectGhosts(1), b.expectGhosts(1)]);
      const frames = () => db.query<{ frame: number }, []>("SELECT frame FROM games ORDER BY hero").all();
      const last = frames();
      // Both individual writes succeed. Only the outer COMMIT checks the constraint.
      db.exec(`CREATE TEMP TABLE parents(id INTEGER PRIMARY KEY);
        CREATE TEMP TABLE deferred(id INTEGER REFERENCES parents(id) DEFERRABLE INITIALLY DEFERRED);
        CREATE TEMP TRIGGER fail_commit AFTER UPDATE OF frame ON games WHEN NEW.hero='${second.hero}'
        BEGIN INSERT INTO deferred VALUES(1); END;`);
      await b.closed;
      expect(frames()).toEqual(last);
      await a.closed;
      expect(db.inTransaction).toBe(false);
      for (const [socket, owner] of [
        [a, first],
        [b, second],
      ] as const) {
        const row = db
          .query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?")
          .get(owner.hero);
        expect(row?.frame).toBe(socket.frame);
      }
      db.exec("DROP TRIGGER fail_commit");
      const c = connect(first),
        d = connect(second);
      await Promise.all([c.expectGhosts(1), d.expectGhosts(1)]);
      expect(c.views[0]?.frame).toBe(a.frame + 1);
      expect(d.views[0]?.frame).toBe(b.frame + 1);
      // A failure confined to one savepoint must not disconnect the other player.
      db.exec(`CREATE TEMP TRIGGER fail_one BEFORE UPDATE OF frame ON games WHEN NEW.hero='${first.hero}'
        BEGIN SELECT RAISE(ABORT,'one game failed'); END;`);
      await c.closed;
      const before = d.frame;
      await d.expectGhosts(0);
      expect(d.frame).toBeGreaterThan(before);
      await d.close();
    } finally {
      await server.stop();
      db.close();
      rmSync(site, { recursive: true });
    }
  },
  30000,
);
