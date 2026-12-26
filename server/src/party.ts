import { Console, type Input, type Program } from "./console.ts";

const RECORD = 0x74;
const GAME_STATE = 0x020f33d8;
const WIRELESS_PLAYERS = 0x020fefec + 0x100d;

export type PartyCheckpoint = {
  host: Uint8Array;
  guests: { slot: number; state: Uint8Array; home: Uint8Array }[];
  records: Uint8Array;
  /** Zero unless the host is finishing an explicit departure from this slot. */
  lastGuest: number;
};

export class Party {
  readonly #players = new Map<number, Console>();
  readonly #home = new Map<Console, Uint8Array>();
  readonly #records = new Uint8Array(4 * RECORD);
  #mask = 0;
  #lastGuest = 0;

  constructor(host: Console) {
    if (host.receiveParty) throw new Error("already in a party");
    this.#connect(0, host);
  }

  get players(): ReadonlyMap<number, Console> {
    return this.#players;
  }

  linkState() {
    return { records: this.#records.slice(), lastGuest: this.#lastGuest };
  }

  home(guest: Console) {
    const home = this.#home.get(guest);
    if (!home) throw new Error("Missing guest home");
    return home.slice();
  }

  /** Capture the whole Visit between frames, including a host still ending the session. */
  checkpoint(): PartyCheckpoint {
    const host = this.#players.get(0);
    if (!host) throw new Error("party has ended");
    const guests: PartyCheckpoint["guests"] = [];
    for (const [slot, player] of this.#players) {
      if (slot) guests.push({ slot, state: player.state(), home: this.home(player) });
    }
    return { host: host.state(), guests, ...this.linkState() };
  }

  static restore(program: Program, checkpoint: PartyCheckpoint) {
    function restorePlayer(state: Uint8Array) {
      const player = new Console(program, { bootTime: 0 });
      player.restore(state);
      return player;
    }
    const party = new Party(restorePlayer(checkpoint.host));
    party.#records.set(checkpoint.records);
    party.#lastGuest = checkpoint.lastGuest;
    // Console states include the game's link and join tasks. Rebuild the callbacks
    // and mask from the active slots without starting another join.
    for (const { slot, state, home } of checkpoint.guests) {
      const guest = restorePlayer(state);
      party.#home.set(guest, new Uint8Array(home));
      party.#connect(slot, guest);
    }
    return party;
  }

  #connect(slot: number, player: Console) {
    this.#players.set(slot, player);
    this.#mask |= 1 << slot;
    player.receiveParty = (to) => {
      player.memory.set(this.#records, to);
      return this.#mask;
    };
  }

  join(guest: Console) {
    if (this.#lastGuest) throw new Error("party has ended");
    if (guest.receiveParty) throw new Error("already in a party");
    if (!guest.game.party_ready(0)) throw new Error("guest is not ready");
    const joining = [1, 2, 3].find(
      (slot) =>
        !this.#players.has(slot) && [...this.#players.values()].every((c) => c.game.party_ready(slot)),
    );
    if (!joining) throw new Error("need a free field and Hero slot");
    this.#home.set(guest, guest.state());
    const mask = this.#mask | (1 << joining);
    const name = guest.game.party_join(joining, mask, joining);
    for (const [slot, player] of this.#players) {
      const to = player.game.party_join(slot, mask, joining);
      player.memory.set(guest.memory.subarray(name, name + 12), to);
    }
    this.#connect(joining, guest);
    return joining;
  }

  #suspension(absent: readonly number[]) {
    if (!absent.length || absent.some((slot) => !this.#players.has(slot))) return;
    const present = [...this.#players.keys()].filter((slot) => !absent.includes(slot));
    const replacement = present[0];
    if (replacement === undefined) return;
    const status = this.#players.get(0)?.game.party_pending(this.#mask);
    if (!status) {
      // The winning action may already have been submitted. A legacy boss
      // also needs the host to finish the victory message to release rewards.
      const recaps = [...this.#players].filter(
        ([slot, player]) => absent.includes(slot) && player.game.party_recap(0),
      );
      if (recaps.length) return { recaps };
      return;
    }
    const pending = Number(status & 15n);
    if (present.some((slot) => pending & (1 << slot))) return;
    for (const [slot, player] of this.#players) {
      if (slot && player.game.party_pending(this.#mask) !== status) return;
    }
    const owner = Number((status >> 4n) & 15n);
    return { pending, owner: absent.includes(owner) ? replacement : owner };
  }

  /** Pass the Visit's current disconnected slots, never a list supplied by a client. */
  canSuspend(absent: readonly number[]) {
    return this.#suspension(absent) !== undefined;
  }

  /** Skip missing commands or let absent players finish their passive results. */
  suspend(absent: readonly number[]) {
    const decision = this.#suspension(absent);
    if (!decision) return false;
    if (decision.recaps) {
      for (const [, player] of decision.recaps) player.game.party_recap(1);
      return true;
    }
    for (const player of this.#players.values()) player.game.party_suspend(decision.pending, decision.owner);
    return true;
  }

  // Explicit departure only. After the last guest, keep calling frame
  // until the host's receiveParty clears and it can run solo again.
  leave(slot: number) {
    const guest = this.#players.get(slot);
    const home = guest && this.#home.get(guest);
    if (!guest || !home) throw new Error("no guest in this slot");
    this.#mask &= ~(1 << slot);
    this.#players.delete(slot);
    if (this.#players.size === 1) this.#lastGuest = slot;
    this.#records.fill(0, slot * RECORD, (slot + 1) * RECORD);
    this.#home.delete(guest);
    delete guest.receiveParty;
    const at = guest.game.party_progress();
    const progress = at && guest.memory.slice(at, at + guest.game.party_progress_size());
    guest.restore(home);
    if (progress) {
      guest.memory.set(progress, at);
      guest.game.party_return();
    }
  }

  // Freeze all outgoing records before any player runs. Each has a 16-byte
  // movement header and five 20-byte packets.
  frame(inputs: readonly Input[]) {
    for (const [slot, player] of this.#players) {
      const start = player.game.party_record();
      this.#records.set(player.memory.subarray(start, start + RECORD), slot * RECORD);
    }
    for (const [slot, player] of this.#players) player.frame(inputs[slot] ?? { buttons: 0 });

    const host = this.#players.get(0);
    if (!host || !this.#lastGuest) return;
    if (host.game.party_ready(0)) {
      delete host.receiveParty;
      this.#players.delete(0);
    } else if (host.memory[WIRELESS_PLAYERS] === 1 && host.game.party_ready(this.#lastGuest)) {
      // Removing guests leaves hosting active, which blocks Quick Save.
      // Ask the field loop (ov017_021941fc) to run EndLocalWirelessSession
      // once the game has removed everyone and finished any queued work.
      const resources = host.view.getUint32(GAME_STATE, true);
      host.memory[resources + 0x42e1] = 1;
    }
  }
}
