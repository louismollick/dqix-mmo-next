import type { AskKind, SocialAction, SocialEvent, Target, TreasureAnnouncement } from "@dqix/wire/social";
import type { Accounts } from "./accounts.ts";
import type { Program } from "./console.ts";
import { personalDetails } from "./disclosure.ts";
import { Friends } from "./friends.ts";
import type { Game } from "./game.ts";
import type { Socket } from "./main.ts";
import { hostOf, Visit } from "./visit.ts";
import { readVitals } from "./vitals.ts";

type Invitation = { from: Socket; to: Socket; kind: AskKind; expires: number };

function send(socket: Socket, event: SocialEvent) {
  if (socket.data.online) socket.send(JSON.stringify(event));
}
function notice(socket: Socket, text: string, inspection?: string) {
  send(socket, { type: "notice", text, ...(inspection && { inspection }) });
}

function place(socket: Socket) {
  return socket.data.game?.console.view.getUint16(0x020fb3f0, true);
}

function room(socket: Socket) {
  return socket.data.visit?.room ?? `map-${place(socket)}`;
}

function settled(game: Game) {
  const vitals = readVitals(game.console);
  return vitals && !vitals.battle && game.console.game.party_field_ready();
}

// Pavo's inn triggers use main story record zero. The active chapter
// used for the return check below can be a regional one.
function canReachPavo({ console: { view } }: Game) {
  const chapter = view.getUint8(0x02108844);
  return chapter > 3 || (chapter === 3 && view.getUint8(0x02108845) >= 1);
}

export function canJoin(group: Game[], guest: Game) {
  if (group.length >= 4) return "This Visit is full.";
  const host = group[0];
  if (!host || ![...group, guest].every(settled)) return "Finish any conversations, menus and battles first.";
  if (!guest.hasLog || !host.hasLog) return "Both Heroes need a church save first.";
  if (!canReachPavo(host) || !canReachPavo(guest))
    return "Both Heroes need access to Pavo in Stornway first.";
  // Until cross-chapter returns are verified, require the same chapter.
  const chapter = (game: Game) => game.console.view.getUint32(0x020f33d8 + 0x5cb0, true);
  if (!chapter(host) || chapter(host) !== chapter(guest))
    return "These Heroes are at different points in the story.";
  if (
    !guest.console.game.party_ready(0) ||
    ![1, 2, 3].some((slot) => group.every((g) => g.console.game.party_ready(slot)))
  )
    return "Leave a free party slot and finish any pending actions first.";
}

/** Invitations belong to the two connections. A Visit belongs to the Heroes,
 * including offline seats, and can be reopened by any member. */
export class Online {
  readonly #turns = new WeakMap<Visit, { id: string; slots: number[] }>();
  readonly #asks = new Map<string, Invitation>();
  readonly #restoring = new Map<string, Promise<Visit>>();
  readonly #friends: Friends;
  readonly #visibility = new Map<string, Map<string, boolean>>();

  constructor(
    private readonly sockets: Map<string, Socket>,
    private readonly accounts: Accounts,
    private readonly limit = 8,
  ) {
    if (!Number.isInteger(limit) || limit < 4 || limit > 8) throw new Error("Choose 4 to 8 seats");
    this.#friends = new Friends(accounts.db);
  }

  // Ghost drawing may check each pair every frame. Invalidate on any social change or disconnect.
  canSee(viewer: Socket, other: Socket) {
    return !!(viewer.data.online && other.data.online && this.#visible(viewer.data.hero, other.data.hero));
  }

  #visible(viewer: string, other: string) {
    // Each viewer checks every nearby Hero every tick. Use the existing
    // IDs directly instead of building and hashing a new key for each pair.
    let peers = this.#visibility.get(viewer);
    if (!peers) {
      peers = new Map();
      this.#visibility.set(viewer, peers);
    }
    const cached = peers.get(other);
    if (cached !== undefined) return cached;
    const visible = this.#friends.visible(viewer, other);
    peers.set(other, visible);
    return visible;
  }

  #hears(viewer: Socket, sender: Socket) {
    if (viewer === sender) return true;
    const a = this.#friends.owner(viewer.data.hero);
    const b = this.#friends.owner(sender.data.hero);
    return a && b && this.canSee(viewer, sender) && !this.#friends.muted(a, b);
  }

  *guests(viewer: Socket) {
    if (viewer.data.retired || !viewer.data.online || viewer.data.visit || viewer.data.skipping) return;
    for (const other of this.sockets.values()) {
      const { game, visit, skipping, online } = other.data;
      if (
        other.data.retired ||
        other === viewer ||
        !game ||
        !online ||
        visit ||
        skipping ||
        place(other) !== place(viewer)
      )
        continue;
      // The card includes a greeting and lives in the recipient's save.
      if (!this.#hears(viewer, other) || !this.#hears(other, viewer)) continue;
      const text = game.console.greeting;
      yield { player: game.console, greeting: !personalDetails(text) && !this.#friends.includesCode(text) };
    }
  }

  /** A live notice across maps, subject to the same visibility and mute rules as chat. */
  announce(hero: string, event: TreasureAnnouncement) {
    const sender = this.sockets.get(hero);
    if (!sender?.data.online) return;
    for (const viewer of this.sockets.values()) if (this.#hears(viewer, sender)) send(viewer, event);
  }

  #allowed(from: Socket, to: Socket, kind: AskKind) {
    if (from.data.retired || to.data.retired) return false;
    const [host, guest] = kind === "invite" ? [from, to] : [to, from];
    if (!this.canSee(from, to)) return false;
    for (const seat of host.data.visit?.seats.values() ?? [])
      if (!this.#visible(seat.hero, guest.data.hero)) return false;
    return true;
  }

  admits(hero: string) {
    const all = new Set([...this.sockets.keys(), hero]);
    const seats = this.accounts.db.query<{ hero: string }, [string]>(
      "SELECT hero FROM seats WHERE host=(SELECT host FROM seats WHERE hero=?)",
    );
    for (const id of all) for (const row of seats.all(id)) all.add(row.hero);
    return all.size <= this.limit;
  }

  async resume(socket: Socket, program: Program, visits = Visit) {
    const { hero } = socket.data;
    const host = hostOf(this.accounts.db, hero);
    if (!host) return;
    let group: Visit | undefined;
    for (const other of this.sockets.values()) {
      if (other.data.visit?.host.hero === host) group = other.data.visit;
    }
    if (!group) {
      let pending = this.#restoring.get(host);
      if (!pending) {
        pending = visits.open(this.accounts.db, program, host).finally(() => this.#restoring.delete(host));
        this.#restoring.set(host, pending);
      }
      group = await pending;
    }
    const game = [...group.seats.values()].find((g) => g.hero === hero);
    if (!game) throw new Error("Missing seat");
    this.#turns.delete(group);
    socket.data.visit = group;
    return game;
  }

  #dismiss(id: string, ask: Invitation) {
    this.#asks.delete(id);
    send(ask.to, { type: "dismiss", id });
  }

  disconnect(socket: Socket) {
    if (socket.data.visit) this.#turns.delete(socket.data.visit);
    this.#visibility.clear();
    for (const [id, ask] of this.#asks) if (ask.from === socket || ask.to === socket) this.#dismiss(id, ask);
  }

  #nearby(socket: Socket) {
    const here = place(socket);
    if (!here) return [];
    return [...this.sockets.values()].filter(
      (s) => s !== socket && place(s) === here && this.canSee(socket, s),
    );
  }

  // Only an authenticated connection can hold a seat. Include a Hero
  // reconnecting during replay as present, even before their first picture.
  #turn(group: Visit) {
    const slots = [...group.seats].filter(([, g]) => !this.sockets.has(g.hero)).map(([slot]) => slot);
    if (!slots.length || !group.canSuspend(slots)) {
      this.#turns.delete(group);
      return;
    }
    const current = this.#turns.get(group);
    if (current && current.slots.length === slots.length && current.slots.every((s, i) => slots[i] === s))
      return current;
    const offer = { id: crypto.randomUUID(), slots };
    this.#turns.set(group, offer);
    return offer;
  }

  #continue(socket: Socket, id: string) {
    const group = socket.data.visit;
    if (!group) return;
    const offer = this.#turn(group);
    if (offer?.id !== id) return notice(socket, "This turn has changed.");
    this.#turns.delete(group);
    try {
      if (!group.suspend(offer.slots)) return notice(socket, "This turn has changed.");
    } catch (e) {
      this.stop([...group.seats.values()], e);
      return;
    }
    this.refresh();
  }

  refresh() {
    for (const [id, ask] of this.#asks)
      if (ask.expires <= Date.now() || !this.#allowed(ask.from, ask.to, ask.kind)) this.#dismiss(id, ask);
    // A profile is the same for every viewer in this refresh. Visibility
    // and which fields to disclose still depend on the viewer.
    const profiles = new Map<Game, Game["profile"]>();
    const read = (game: Game) => {
      if (!profiles.has(game)) profiles.set(game, game.profile);
      return profiles.get(game);
    };
    for (const { data } of this.sockets.values()) {
      if (!data.online || !data.game) continue;
      const self = this.sockets.get(data.hero);
      const account = this.#friends.owner(data.hero);
      if (!self || !account) continue;
      const player = read(data.game);
      const code = player ? this.#friends.card({ id: data.hero, name: player.name }) : "";
      const settings = this.#friends.list(account, data.hero, (id) => {
        const friend = this.sockets.get(id);
        return !!friend?.data.game && this.canSee(self, friend) && !!read(friend.data.game);
      });
      const nearby = this.#nearby(self).flatMap(({ data: { game } }) => {
        const profile = game && read(game);
        return game && profile
          ? [{ id: game.hero, name: profile.name, level: profile.level, title: game.title }]
          : [];
      });
      const visit = Array.from(data.visit?.seats.values() ?? [])
        .filter((g) => this.#visible(data.hero, g.hero))
        .map((g) => ({
          id: g.hero,
          name: read(g)?.name ?? "Hero",
          connected: this.sockets.get(g.hero)?.data.game === g,
        }));
      const host = data.visit?.host.hero;
      const event: SocialEvent = {
        type: "roster",
        room: room(self),
        continueTurn: data.visit ? (this.#turn(data.visit)?.id ?? null) : null,
        you: data.hero,
        nearby,
        visit,
        host: host && this.#visible(data.hero, host) ? host : null,
        code,
        ...settings,
      };
      const next = JSON.stringify(event);
      if (data.roster !== next && self.send(next) !== 0) data.roster = next;
    }
  }

  #find(self: Socket, to: Target) {
    const players = [...this.sockets.values()].filter(
      (s) =>
        s !== self &&
        this.canSee(self, s) &&
        s.data.game?.player &&
        ("id" in to
          ? s.data.hero === to.id
          : s.data.game.player.name.toLowerCase() === to.name.toLowerCase()),
    );
    if (players.length === 1) return players[0];
    notice(
      self,
      players.length
        ? "More than one Hero has that name. Pick one from the list."
        : "That Hero is unavailable.",
    );
  }

  receive(socket: Socket, action: SocialAction) {
    const data = socket.data;
    if (action.type === "online") {
      data.online = true;
      return;
    }
    const me = this.accounts.authenticate(data.token);
    if (!data.online || !data.game || !me || me !== this.#friends.owner(data.hero)) return;
    const now = Date.now();
    data.credit = Math.min(6, data.credit + (now - data.lastSocial) / 1000) - 1;
    data.lastSocial = now;
    if (data.credit < 0) {
      data.credit = 0;
      return notice(socket, "Please wait a moment.", action.type === "inspect" ? action.id : undefined);
    }
    if (action.type === "inspect") {
      const own = action.id === data.hero;
      const target = own ? socket : this.#nearby(socket).find((s) => s.data.hero === action.id);
      const card = target?.data.game?.card(own);
      if (!card) return notice(socket, "This Hero is unavailable.", action.id);
      return send(socket, { type: "card", id: action.id, ...card });
    }
    if (action.type === "continue") return this.#continue(socket, action.turn);
    if (action.type === "leave") return this.#leave(socket);
    const from = data.game.player;
    // A sender may disconnect before the first roster tick. Their line must remain reportable.
    if (from) this.#friends.card(from);
    if (action.type !== "answer" && action.type !== "chat" && action.type !== "ask") {
      if (action.type === "request" && "id" in action && !this.#find(socket, { id: action.id })) return;
      const message = this.accounts.db.transaction(() => this.#friends.change(me, from, action))();
      this.#visibility.clear();
      if (message) notice(socket, message);
      this.refresh();
      return;
    }
    if (!from) return notice(socket, "Choose a Hero name first.");
    if (action.type === "answer") {
      const ask = this.#asks.get(action.id);
      if (!ask || ask.to !== socket || ask.expires <= now)
        return notice(socket, "This invitation is no longer available.");
      this.#dismiss(action.id, ask);
      if (
        this.sockets.get(ask.from.data.hero) !== ask.from ||
        !this.accounts.authenticate(ask.from.data.token) ||
        !this.#allowed(ask.from, socket, ask.kind)
      )
        return;
      if (!action.accept) return notice(ask.from, `${from.name} declined.`);
      return ask.kind === "invite" ? this.#join(ask.from, socket) : this.#join(socket, ask.from);
    }
    if (action.type === "chat" && (personalDetails(action.text) || this.#friends.includesCode(action.text)))
      return notice(socket, "Keep personal and contact details out of chat.");
    if (action.type === "chat" && "room" in action) {
      if (action.room !== room(socket)) return notice(socket, "Chat changed. Your message wasn’t sent.");
      if (data.visit) {
        for (const member of data.visit.seats.values()) {
          const s = this.sockets.get(member.hero);
          if (s && this.#hears(s, socket)) send(s, { type: "line", scope: "visit", from, text: action.text });
        }
      } else {
        if (!place(socket)) return notice(socket, "Enter a map to chat.");
        for (const s of [socket, ...this.#nearby(socket)])
          if (this.#hears(s, socket)) send(s, { type: "line", scope: "map", from, text: action.text });
      }
      return;
    }
    const other = this.#find(socket, action.to);
    const to = other?.data.game?.player;
    if (!other || !to) return;
    if (action.type === "chat") {
      if (!this.#hears(other, socket)) return notice(socket, "That Hero is unavailable.");
      for (const s of [socket, other])
        send(s, { type: "line", scope: "whisper", from, to, text: action.text });
      return;
    }
    if (!this.#allowed(socket, other, action.kind)) return notice(socket, "That Visit is unavailable.");
    for (const ask of this.#asks.values()) {
      if (ask.from === socket && ask.to === other) return notice(socket, "Invitation already sent.");
    }
    const id = crypto.randomUUID();
    this.#asks.set(id, { from: socket, to: other, kind: action.kind, expires: now + 60000 });
    send(other, { type: "ask", from, kind: action.kind, id });
    notice(socket, `Request sent to ${to.name}.`);
  }

  #join(host: Socket, guest: Socket) {
    const group = host.data.visit;
    const a = host.data.game,
      b = guest.data.game;
    if (!a || !b) return;
    const games = group ? [...group.seats.values()] : [a];
    const reason =
      guest.data.visit || (group && (group.host !== a || group.seats.size < 2))
        ? "Finish the current Visit first."
        : canJoin(games, b);
    if (reason) {
      notice(host, reason);
      return notice(guest, reason);
    }
    try {
      if (group) group.join(b);
      host.data.visit = guest.data.visit = group ?? Visit.start(a, b);
      this.disconnect(guest);
    } catch (e) {
      this.stop([...games, b], e);
    }
  }

  #leave(socket: Socket) {
    const group = socket.data.visit;
    if (!group) return;
    const games = [...group.seats.values()];
    const host = group.host === socket.data.game;
    const leaving = [...group.seats].filter(([slot, g]) => slot && (host || g === socket.data.game));
    if (!leaving.length) return;
    if (
      !leaving.every(([, g]) => {
        if (settled(g)) return g.console.game.party_progress();
        // Never answer a prompt for the guest. The host can end the Visit
        // while the offline guest is reading an unchanged field dialogue.
        return (
          host &&
          !this.sockets.has(g.hero) &&
          !readVitals(g.console) &&
          readVitals(g.console, true)?.battle === false &&
          g.console.game.party_progress_current?.()
        );
      }) ||
      (host && !settled(group.host))
    )
      return notice(socket, "Finish joining, conversations and battles before leaving.");
    try {
      this.accounts.db.transaction(() => {
        for (const [slot] of leaving) group.leave(slot);
      })();
      for (const [, game] of leaving) {
        const s = this.sockets.get(game.hero);
        if (!s) continue;
        delete s.data.visit;
        s.data.listen = true;
        s.data.encoder.invalidateDrawing();
        notice(s, "You’re back in your own world.");
      }
    } catch (e) {
      this.stop(games, e);
    }
  }

  stop(games: Game[], e: unknown) {
    console.error(e);
    for (const game of games) {
      const s = this.sockets.get(game.hero);
      if (!s) continue;
      this.sockets.delete(game.hero);
      this.disconnect(s);
      s.close(4003, "Game stopped");
    }
  }
}
