import { afterEach, expect, test } from "bun:test";
import type { SocialAction, SocialEvent } from "@dqix/wire/social";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { parseMessage } from "../src/input.ts";
import type { Socket } from "../src/main.ts";
import { Online } from "../src/online.ts";

const databases = new Set<Accounts>();
afterEach(() => {
  for (const accounts of databases) accounts.db.close();
  databases.clear();
});

function world() {
  const accounts = new Accounts(openDatabase(":memory:"));
  databases.add(accounts);
  const sockets = new Map<string, Socket>();
  let online = new Online(sockets, accounts);

  // Only game state and the WebSocket transport are simulated. Authentication,
  // message parsing, recipient checks and SQLite writes use the server path.
  function connect(name: string, account = accounts.provision(), refresh = true) {
    const id = accounts.create(account.id)?.id;
    const token = accounts.signIn(account.code);
    if (!id || !token) throw new Error("Missing Hero");
    const events: SocialEvent[] = [];
    const player = { name, id };
    const game = {
      hero: id,
      player,
      profile: { name, level: 1, vocation: 1 },
      title: null,
      console: { view: { getUint16: () => 1 } },
    };
    const socket = {
      data: { hero: id, token, game, credit: 6, lastSocial: Date.now() },
      send(text: string) {
        events.push(JSON.parse(text));
        return 1;
      },
    } as unknown as Socket;
    sockets.set(id, socket);
    online.receive(socket, { type: "online" });
    if (refresh) online.refresh();
    return {
      id,
      account,
      socket,
      events,
      game,
      roster() {
        const last = events.findLast((e) => e.type === "roster");
        if (!last) throw new Error("No roster");
        return last;
      },
      send(action: SocialAction) {
        const message = parseMessage(JSON.stringify(action));
        if (
          !message ||
          message.type === "skip" ||
          message.type === "input" ||
          message.type === "heartbeat" ||
          message.type === "listen"
        )
          throw new Error("Invalid action");
        socket.data.credit = 6;
        online.receive(socket, message);
      },
      close() {
        online.disconnect(socket);
        sockets.delete(id);
        online.refresh();
      },
    };
  }
  return {
    connect,
    db: accounts.db,
    get online() {
      return online;
    },
    restart() {
      online = new Online(sockets, accounts);
      online.refresh();
    },
  };
}

test("only the recipient can accept, only selected friends share presence, and stale actions fail", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B"),
    c = w.connect("C");
  a.send({ type: "request", id: b.id });
  expect(b.roster().friends).toEqual([{ id: a.id, name: "A", state: "incoming", online: false }]);
  a.send({ type: "friend", action: "accept", id: b.id });
  c.send({ type: "friend", action: "accept", id: a.id });
  expect(a.roster().friends[0]?.state).toBe("pending");
  b.send({ type: "friend", action: "accept", id: a.id });
  a.send({ type: "friend", action: "cancel", id: b.id });
  expect(a.roster().friends[0]).toMatchObject({ state: "friend", online: true });
  b.close();
  const alt = w.connect("Another", b.account);
  w.restart();
  expect(a.roster().friends[0]).toEqual({ id: b.id, name: "B", state: "friend", online: false });
  expect(alt.roster().friends).toEqual([]);
  expect(JSON.stringify(a.events)).not.toContain(b.account.id);
  alt.send({ type: "friend", action: "remove", id: a.id });
  expect(a.roster().friends[0]?.state).toBe("friend");
  a.send({ type: "friend", action: "remove", id: b.id });
  expect(a.roster().friends).toEqual([]);
  a.send({ type: "request", id: alt.id });
  alt.send({ type: "friend", action: "decline", id: a.id });
  expect(a.roster().friends).toEqual([]);
  alt.send({ type: "request", id: a.id });
  alt.send({ type: "friend", action: "cancel", id: a.id });
  expect(a.roster().friends).toEqual([]);
});

test("privacy filters discovery, chat and invitations, with offline requests by rotatable code", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B");
  const old = b.roster().code;
  b.send({ type: "rotate" });
  const code = b.roster().code;
  expect(old).not.toBe(code);
  b.send({ type: "privacy", audience: "friends" });
  expect(a.roster().nearby).toEqual([]);
  expect(w.online.canSee(a.socket, b.socket)).toBe(false);
  a.send({ type: "ask", kind: "visit", to: { id: b.id } });
  a.send({ type: "chat", to: { name: "B" }, text: "hello" });
  a.send({ type: "chat", room: "map-1", text: "hello" });
  a.send({ type: "request", id: b.id });
  expect(b.events.some((e) => e.type === "line" || e.type === "ask")).toBe(false);
  expect(b.roster().friends).toEqual([]);
  b.close();
  w.restart();
  a.send({ type: "request", code: old });
  expect(a.roster().friends).toEqual([]);
  a.send({ type: "request", code: `${code.slice(0, 5).toLowerCase()}-${code.slice(5)}` });
  const other = w.connect("Other", b.account);
  expect(other.roster().audience).toBe("friends");
  other.send({ type: "friend", id: a.id, action: "accept" });
  expect(w.online.canSee(a.socket, other.socket)).toBe(false);
  expect(other.roster().friends).toEqual([]);
  expect(a.roster().friends[0]?.state).toBe("pending");
  a.send({ type: "request", code: other.roster().code });
  other.send({ type: "friend", id: a.id, action: "accept" });
  expect(w.online.canSee(a.socket, other.socket)).toBe(true);
  expect(a.roster().friends).toContainEqual({ id: b.id, state: "pending", name: "B", online: false });
  a.send({ type: "privacy", audience: "nobody" });
  expect(other.roster().friends[0]?.online).toBe(false);
  expect(w.online.canSee(a.socket, other.socket)).toBe(false);
  const stranger = w.connect("C");
  stranger.send({ type: "request", code: a.roster().code });
  expect(stranger.roster().friends).toEqual([]);
});

test("mute filters received messages, block revokes asks, friendship and access across accounts", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B"),
    alt = w.connect("Alt", a.account);
  a.send({ type: "request", id: b.id });
  b.send({ type: "friend", action: "accept", id: a.id });
  b.send({ type: "protect", id: a.id, mode: "mute" });
  alt.send({ type: "chat", room: "map-1", text: "nearby" });
  a.send({ type: "chat", to: { id: b.id }, text: "private" });
  expect(b.events.some((e) => e.type === "line")).toBe(false);
  expect(w.online.canSee(b.socket, a.socket)).toBe(true);
  b.send({ type: "protect", id: a.id, mode: "allow" });
  a.send({ type: "chat", to: { id: b.id }, text: "hello" });
  expect(b.events.some((e) => e.type === "line")).toBe(true);
  alt.send({ type: "ask", kind: "invite", to: { id: b.id } });
  const ask = b.events.find((e) => e.type === "ask");
  if (!ask) throw new Error("No invitation");
  b.send({ type: "protect", mode: "block", id: a.id });
  expect(b.events).toContainEqual({ type: "dismiss", id: ask.id });
  b.send({ type: "answer", id: ask.id, accept: true });
  expect(b.events.at(-1)).toMatchObject({ type: "notice" });
  w.restart();
  expect(w.online.canSee(b.socket, alt.socket)).toBe(false);
  expect(w.online.canSee(a.socket, b.socket)).toBe(false);
  expect(a.roster().friends).toEqual([]);
  expect(b.roster().nearby).toEqual([]);
  alt.send({ type: "request", code: b.roster().code });
  expect(b.roster().friends).toEqual([]);
  alt.send({ type: "ask", kind: "visit", to: { name: "B" } });
  expect(b.events.filter((e) => e.type === "ask")).toHaveLength(1);
  b.send({ type: "protect", mode: "allow", id: a.id });
  expect(w.online.canSee(b.socket, alt.socket)).toBe(true);
  expect(a.roster().friends).toEqual([]);
});

test("a block in an active Visit hides the member and prevents contact and new joins via the host", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B"),
    host = w.connect("H");
  const group = {
    room: "visit-1",
    canSuspend: () => false,
    host: host.game,
    seats: new Map([
      [0, host.game],
      [1, a.game],
      [2, b.game],
    ]),
  };
  for (const p of [host, a, b]) Object.assign(p.socket.data, { visit: group });
  a.send({ type: "protect", mode: "block", id: b.id });
  expect(b.roster().visit.map((p) => p.id)).toEqual([host.id, b.id]);
  b.send({ type: "chat", room: group.room, text: "hello" });
  expect(a.events.some((e) => e.type === "line")).toBe(false);
  expect(host.events.some((e) => e.type === "line")).toBe(true);
  group.seats.delete(2);
  delete b.socket.data.visit;
  a.close();
  host.send({ type: "ask", kind: "invite", to: { id: b.id } });
  b.send({ type: "ask", kind: "visit", to: { id: host.id } });
  for (const p of [host, b]) expect(p.events.some((e) => e.type === "ask")).toBe(false);
});

test("map firsts reach online listeners across maps, with chat privacy and no reconnect history", () => {
  const w = world();
  const a = w.connect("A");
  const b = w.connect("B");
  const c = w.connect("C");
  const d = w.connect("D");
  const e = w.connect("E");
  b.game.console.view.getUint16 = () => 2;
  c.send({ type: "protect", id: a.id, mode: "mute" });
  a.send({ type: "protect", id: d.id, mode: "block" });
  e.send({ type: "privacy", audience: "friends" });
  const event = {
    type: "treasure",
    name: "A",
    achievement: "both",
    map: { kind: "regular", quality: 248, seed: 165 },
  } as const;
  expect(parseMessage(JSON.stringify(event))).toBeUndefined();
  w.online.announce(a.id, event);
  w.restart();
  const late = w.connect("Late");
  expect(late.events).not.toContainEqual(event);
  for (const p of [a, b]) expect(p.events.filter((v) => v.type === "treasure")).toEqual([event]);
  for (const p of [c, d, e]) expect(p.events).not.toContainEqual(event);

  a.send({ type: "privacy", audience: "nobody" });
  w.online.announce(a.id, event);
  a.close();
  w.online.announce(a.id, event);
  expect(b.events.filter((v) => v.type === "treasure")).toEqual([event]);
});

test("reports use authenticated identities and a fixed reason, never chat or client metadata", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B", undefined, false);
  b.send({ type: "chat", room: "map-1", text: "unrelated" });
  b.close();
  const report = { type: "report", id: b.id, reason: "Spam", reporter: b.account.id, chat: "extra" } as const;
  a.send(report);
  const rows = w.db.query("SELECT * FROM reports").all();
  expect(rows).toEqual([
    { reporter: a.account.id, target: b.account.id, reason: "Spam", created: expect.any(Number) },
  ]);
  for (const action of [
    { ...report, reason: "free text" },
    { type: "protect", mode: "foo", id: b.id },
    { type: "privacy", audience: "x" },
    { type: "request", code: "123", id: b.id },
  ])
    expect(parseMessage(JSON.stringify(action))).toBeUndefined();
});

test("common personal disclosures never reach chat or whispers", () => {
  const w = world();
  const a = w.connect("A"),
    b = w.connect("B");
  for (const text of [
    "x@example.test",
    "555-010-1234",
    "１２３４５６７",
    "My address is here",
    "https://example.test",
    "123 Example Street",
    "192.0.2.1",
    "my real name is A",
    a.account.code,
    "-012345678901234567890123456789-",
    "AbcdE-12345",
    a.roster().code,
    "I'm 13",
  ]) {
    a.send({ type: "chat", room: "map-1", text });
    a.send({ type: "chat", to: { id: b.id }, text });
  }
  expect(b.events.some((e) => e.type === "line")).toBe(false);
  a.send({ type: "chat", room: "map-1", text: "Meet at level 12?" });
  expect(b.events.at(-1)).toMatchObject({ type: "line", text: "Meet at level 12?" });
});

test("only Visit members can continue a blocked turn, once and only for the current offline seats", () => {
  const w = world();
  const host = w.connect("Host");
  const guest = w.connect("Guest");
  const other = w.connect("Other");
  const spectator = w.connect("Spectator");
  let blocked = true;
  const continued: number[][] = [];
  const group = {
    room: "battle",
    host: host.game,
    seats: new Map([
      [0, host.game],
      [1, guest.game],
      [2, other.game],
    ]),
    canSuspend: () => blocked,
    suspend(slots: number[]) {
      continued.push(slots);
      blocked = false;
      return true;
    },
  };
  for (const p of [host, guest, other]) Object.assign(p.socket.data, { visit: group });
  w.online.refresh();
  expect(guest.roster().continueTurn).toBeNull();
  host.close();
  const first = guest.roster().continueTurn;
  if (!first) throw new Error("Missing turn");
  expect(spectator.roster().continueTurn).toBeNull();
  spectator.send({ type: "continue", turn: first });
  guest.send({ type: "continue", turn: crypto.randomUUID() });
  expect(continued).toEqual([]);
  other.close();
  guest.send({ type: "continue", turn: first });
  expect(continued).toEqual([]);
  const second = guest.roster().continueTurn;
  if (!second) throw new Error("Missing replacement");
  expect(second).not.toBe(first);
  guest.send({ type: "continue", turn: second });
  expect(continued).toEqual([[0, 2]]);
  expect(guest.roster().continueTurn).toBeNull();
  blocked = true;
  w.online.refresh();
  guest.send({ type: "continue", turn: second });
  expect(continued).toHaveLength(1);
  const third = guest.roster().continueTurn;
  if (!third) throw new Error("Missing replacement");
  blocked = false;
  guest.send({ type: "continue", turn: third });
  expect(continued).toHaveLength(1);
});

test("eight-character legacy codes stay out of chat and whispers without censoring ordinary words", () => {
  const w = world(),
    a = w.connect("A"),
    b = w.connect("B");
  w.db.query("UPDATE social_cards SET code='BCDEFGHJ' WHERE hero=?").run(a.id);
  w.restart();
  for (const code of ["BCDEFGHJ", "BCDE-FGHJ", "B-CDEFGHJ", "bcdef-ghj", "bcde fghj", "ＢＣＤＥＦＧＨＪ"]) {
    a.send({ type: "chat", room: "map-1", text: `code ${code}` });
    a.send({ type: "chat", to: { id: b.id }, text: code });
  }
  expect(b.events.some((e) => e.type === "line")).toBe(false);
  a.send({ type: "chat", room: "map-1", text: "treasure" });
  expect(b.events.at(-1)).toMatchObject({ type: "line", text: "treasure" });
  b.send({ type: "request", code: "bcde-fghj" });
  expect(a.roster().friends[0]?.state).toBe("incoming");
});
