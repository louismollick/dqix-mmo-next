/**
 * The DS's sound driver: runs the sequences of 16 players, gives their notes
 * to 16 channels, and works out each channel's volume, pitch and pan 192
 * times a second. It makes no sound itself: the mixer plays the channels on
 * the client, and on the server nothing does. Everything it knows is in
 * `state`, plain data that can be sent to a client that joins late.
 */
import {
  type Bank,
  type Instrument,
  instrumentOf,
  NOISE,
  PCM,
  SQUARE,
  type StreamInfo,
  type Wave,
} from "./archive.ts";
import type { ArchiveName, SoundMessage } from "./messages.ts";
import {
  attackRate,
  CHANNEL_VOLUME,
  decayRate,
  SILENCE,
  shiftOf,
  sine,
  squareDecibels,
  timerAt,
} from "./tables.ts";

/** Ticks of the channels' clock (half the DS's bus clock of 33513982 Hz) between two updates. */
export const CLOCKS_PER_UPDATE = 87296;
const CHANNEL_COUNT = 16;

/** What the driver needs from the ROM, by names made with `assetName`. */
export type Assets = {
  sequences: Map<string, Uint8Array>;
  banks: Map<string, Bank>;
  waves: Map<string, Wave>;
  streams: Map<string, StreamInfo>;
};
export const assetName = (archive: ArchiveName, file: number, index?: number) =>
  index === undefined ? `${archive}/${file}` : `${archive}/${file}/${index}`;

type Player = {
  archive: ArchiveName;
  sequence: number;
  offset: number;
  bank: number;
  isPrepared: boolean;
  isPaused: boolean;
  priority: number;
  volume: number;
  fade: number;
  tempo: number;
  tempoCounter: number;
  /** Indexes in `tracks`; -1: not in use. */
  tracks: number[];
  variables: number[];
};

type Track = {
  at: number;
  wait: number;
  /** Waits for its notes to die away, after a note without a length. */
  waitsForNotes: boolean;
  isLegato: boolean; // a note doesn't make the track wait
  isTied: boolean;
  isMuted: boolean;
  isTrue: boolean; // what the last comparison said
  returns: { at: number; loops: number }[];
  program: number;
  priority: number;
  volume: number;
  expression: number;
  bend: number;
  bendRange: number;
  pan: number;
  transpose: number;
  pitch: number; // set by the game
  slides: boolean;
  slideKey: number;
  slideTime: number;
  sweep: number;
  vibrato: Vibrato;
  /** Envelope values that replace the instrument's; 255: they don't. */
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** The channels it may use; 0: any its notes can play on. */
  channelMask: number;
  /** Its notes, the newest first. */
  notes: number[];
};

type Vibrato = { target: number; speed: number; depth: number; range: number; delay: number };
const PITCH = 0;
const VOLUME = 1;

const ATTACK = 0;
const DECAY = 1;
const SUSTAIN = 2;
const RELEASE = 3;

export type Channel = {
  /** The note, as the driver works it out. */
  isActive: boolean;
  isNew: boolean;
  /** What the sound hardware is told at the next update. */
  change: "none" | "start" | "stop";
  track: number; // -1: nobody's any more
  priority: number;
  type: number;
  timer: number;
  key: number;
  rootKey: number;
  velocity: number;
  length: number; // in the sequence's ticks; -1: until it is stopped
  phase: number; // of the envelope: ATTACK to RELEASE
  level: number; // of the envelope, in 1/128 of a tenth of a decibel
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  startPan: number;
  sweep: number;
  sweepLength: number;
  sweepCounter: number;
  isAutoSweep: boolean;
  vibrato: Vibrato;
  vibratoDelay: number;
  vibratoCounter: number;
  trackVolume: number;
  trackFade: number;
  trackPitch: number;
  trackPan: number;
  next: Output;
  nextSound: Sound;
  /** The channel of the sound hardware, as it plays right now. */
  output: Output;
  isPlaying: boolean;
  sound: Sound;
  /** The sample it is at (below 0: about to begin) and how many clocks it has been there. */
  position: number;
  clocks: number;
};
/** A recording of the ROM by its asset name, a square wave that is high for `duty` + 1 of 8 steps, or noise. */
type Sound =
  | { type: "wave" | "stream"; name: string; side: number }
  | { type: "square"; duty: number }
  | { type: "noise" };
type Output = { volume: number; shift: number; pan: number; timer: number };

export type DriverState = {
  players: (Player | null)[];
  tracks: (Track | null)[];
  channels: Channel[];
  globals: number[];
  locked: number;
  masterVolume: number;
  random: number;
};

/** The channels in the order the driver looks for a free one, and those that can play each type of note. */
const SEARCH_ORDER = [4, 5, 6, 7, 2, 0, 3, 1, 8, 9, 10, 11, 14, 12, 15, 13];
const CHANNELS_FOR: Record<number, number> = { [PCM]: 0xffff, [SQUARE]: 0x3f00, [NOISE]: 0xc000 };
/** The timer of a square wave's middle C, a step of eight per sample. */
const SQUARE_TIMER = 8006;

const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);
const int16 = (n: number) => (n << 16) >> 16;
const int8 = (n: number) => (n << 24) >> 24;
const noVibrato = (): Vibrato => ({ target: PITCH, speed: 16, depth: 0, range: 1, delay: 0 });

const idleChannel = (): Channel => ({
  isActive: false,
  isNew: false,
  change: "none",
  track: -1,
  priority: 0,
  type: PCM,
  timer: 0,
  key: 60,
  rootKey: 60,
  velocity: 127,
  length: 0,
  phase: ATTACK,
  level: 0,
  attack: 0,
  decay: 0,
  sustain: 0,
  release: 0,
  startPan: 0,
  sweep: 0,
  sweepLength: 0,
  sweepCounter: 0,
  isAutoSweep: true,
  vibrato: noVibrato(),
  vibratoDelay: 0,
  vibratoCounter: 0,
  trackVolume: 0,
  trackFade: 0,
  trackPitch: 0,
  trackPan: 0,
  next: { volume: 0, shift: 0, pan: 64, timer: 0xffff },
  nextSound: { type: "noise" },
  output: { volume: 0, shift: 0, pan: 64, timer: 0xffff },
  isPlaying: false,
  sound: { type: "noise" },
  position: 0,
  clocks: 0,
});

const newTrack = (at: number): Track => ({
  at,
  wait: 0,
  waitsForNotes: false,
  isLegato: false,
  isTied: false,
  isMuted: false,
  isTrue: true,
  returns: [],
  program: 0,
  priority: 64,
  volume: 127,
  expression: 127,
  bend: 0,
  bendRange: 2,
  pan: 0,
  transpose: 0,
  pitch: 0,
  slides: false,
  slideKey: 60,
  slideTime: 0,
  sweep: 0,
  vibrato: noVibrato(),
  attack: 255,
  decay: 255,
  sustain: 255,
  release: 255,
  channelMask: 0,
  notes: [],
});

export class Driver {
  state: DriverState = {
    players: Array.from({ length: 16 }, () => null),
    tracks: Array.from({ length: 32 }, () => null),
    channels: Array.from({ length: CHANNEL_COUNT }, idleChannel),
    globals: Array.from({ length: 16 }, () => -1),
    locked: 0,
    masterVolume: 127,
    random: 0x12345678,
  };
  readonly #assets: Assets;

  constructor(assets: Assets) {
    this.#assets = assets;
  }

  /** The players whose sequence hasn't ended, as a bit mask: what the game asks to know when a jingle is over. */
  get playing(): number {
    return this.state.players.reduce((mask, player, i) => (player ? mask | (1 << i) : mask), 0);
  }

  /** Does what the game asks. Its sound begins with the next update. */
  receive(message: SoundMessage) {
    const { players, channels } = this.state;
    const each = (mask: number, change: (channel: Channel) => void) => {
      channels.forEach((channel, i) => {
        if (mask & (1 << i)) change(channel);
      });
    };
    switch (message.type) {
      case "start":
      case "prepare":
        this.#prepare(message);
        break;
      case "startPrepared": {
        const player = players[message.player];
        if (player) player.isPrepared = true;
        break;
      }
      case "stop":
        this.#stopPlayer(message.player);
        break;
      case "pause": {
        const player = players[message.player];
        if (!player) break;
        player.isPaused = message.paused;
        if (message.paused)
          for (const track of this.#tracksOf(player)) this.#releaseNotes(track, player, 127);
        break;
      }
      case "player": {
        const player = players[message.player];
        if (player) player[message.parameter] = message.value;
        break;
      }
      case "trackPitch":
      case "trackChannels": {
        const player = players[message.player];
        player?.tracks.forEach((index, i) => {
          const track = this.state.tracks[index];
          if (!track || !(message.tracks & (1 << i))) return;
          if (message.type === "trackPitch") track.pitch = message.pitch;
          else track.channelMask = message.channels;
        });
        break;
      }
      case "lock":
        each(message.channels & ~this.state.locked, (channel) => this.#cut(channel));
        this.state.locked |= message.channels;
        break;
      case "unlock":
        this.state.locked &= ~message.channels;
        break;
      case "stream": {
        const channel = channels[message.channel];
        if (!channel) break;
        channel.sound = {
          type: "stream",
          name: assetName(message.archive, message.stream),
          side: message.side,
        };
        channel.output = {
          volume: message.volume,
          shift: message.shift,
          pan: message.pan,
          timer: message.timer,
        };
        channel.position = message.at;
        channel.clocks = 0;
        channel.isPlaying = true;
        break;
      }
      case "stopChannels":
        each(message.channels, (channel) => {
          channel.isPlaying = false;
        });
        break;
      case "channelVolume":
        each(message.channels, ({ output }) => {
          output.volume = message.volume;
          output.shift = message.shift;
        });
        break;
      case "channelPan":
        each(message.channels, ({ output }) => {
          output.pan = message.pan;
        });
        break;
      case "masterVolume":
        this.state.masterVolume = message.volume;
        break;
      case "unload": {
        const { archive, file } = message;
        players.forEach((player, i) => {
          if (player?.archive === archive && (player.sequence === file || player.bank === file))
            this.#stopPlayer(i);
        });
        for (const channel of channels) {
          const sound = channel.isNew || channel.change === "start" ? channel.nextSound : channel.sound;
          if (sound.type === "wave" && sound.name.startsWith(`${archive}/${file}/`)) this.#cut(channel);
        }
        break;
      }
      case "state":
        this.state = message.state;
        break;
    }
  }

  /** One update of the driver, every CLOCKS_PER_UPDATE. */
  update() {
    for (const channel of this.state.channels) this.#tellHardware(channel);
    this.state.players.forEach((player, i) => {
      if (!player?.isPrepared) return;
      if (!player.isPaused && this.#play(player)) this.#stopPlayer(i);
      else for (const track of this.#tracksOf(player)) this.#updateNotes(track, player, true);
    });
    for (const channel of this.state.channels) if (channel.isActive) this.#shape(channel);
    this.#random();
  }

  /** Lets the channels play on without a mixer. */
  advance(clocks: number) {
    for (const channel of this.state.channels) {
      if (!channel.isPlaying) continue;
      const passed = channel.clocks + clocks;
      channel.position += Math.floor(passed / channel.output.timer);
      channel.clocks = passed % channel.output.timer;
      this.keepInside(channel);
    }
  }

  /** At the end of its recording a channel goes back to the loop, or stops. */
  keepInside(channel: Channel) {
    if (channel.sound.type === "square" || channel.sound.type === "noise") return;
    const { type, name } = channel.sound;
    const wave = type === "wave" ? this.#assets.waves.get(name) : this.#assets.streams.get(name);
    if (!wave || channel.position < wave.length) return;
    if ("loop" in wave && wave.loop >= 0 && wave.loop < wave.length)
      channel.position = wave.loop + ((channel.position - wave.loop) % (wave.length - wave.loop));
    else channel.isPlaying = false;
  }

  // ---- players and tracks

  #tracksOf(player: Player): Track[] {
    return player.tracks.flatMap((index) => this.state.tracks[index] ?? []);
  }

  #notesOf(track: Track): Channel[] {
    return track.notes.flatMap((n) => this.state.channels[n] ?? []);
  }

  #allocateTrack(at: number): number {
    const index = this.state.tracks.indexOf(null);
    if (index >= 0) this.state.tracks[index] = newTrack(at);
    return index;
  }

  #prepare(message: SoundMessage & { type: "start" | "prepare" }) {
    this.#stopPlayer(message.player);
    const { archive, sequence, offset, bank } = message;
    const events = this.#assets.sequences.get(assetName(archive, sequence));
    // A sequence of several tracks first says which.
    const isSplit = events?.[offset] === 0xfe;
    const first = this.#allocateTrack(isSplit ? offset + 3 : offset);
    if (first < 0 || !events) return;
    const player: Player = {
      archive,
      sequence,
      offset,
      bank,
      isPrepared: message.type === "start",
      isPaused: false,
      priority: 64,
      volume: 127,
      fade: 0,
      tempo: 120,
      tempoCounter: 240,
      tracks: Array.from({ length: 16 }, (_, i) => (i === 0 ? first : -1)),
      variables: Array.from({ length: 16 }, () => -1),
    };
    if (isSplit) {
      const mask = (events[offset + 1] ?? 0) | ((events[offset + 2] ?? 0) << 8);
      for (let i = 1; i < 16; i++) if (mask & (1 << i)) player.tracks[i] = this.#allocateTrack(-1);
    }
    this.state.players[message.player] = player;
  }

  #stopPlayer(index: number) {
    const player = this.state.players[index];
    if (!player) return;
    for (let i = 0; i < 16; i++) this.#stopTrack(player, i);
    this.state.players[index] = null;
  }

  #stopTrack(player: Player, i: number) {
    const index = player.tracks[i] ?? -1;
    const track = this.state.tracks[index];
    if (!track) return;
    this.#releaseNotes(track, player, -1);
    this.state.tracks[index] = null;
    player.tracks[i] = -1;
  }

  /** Lets go of a track's notes: they die away on their own. */
  #releaseNotes(track: Track, player: Player, release: number) {
    this.#updateNotes(track, player, false);
    for (const channel of this.#notesOf(track)) {
      if (channel.isActive) {
        if (release >= 0) channel.release = decayRate(release);
        channel.priority = 1;
        channel.phase = RELEASE;
      }
      channel.track = -1;
    }
    track.notes = [];
  }

  /** Plays the ticks of a sequence that fall in this update. True: it has ended. */
  #play(player: Player): boolean {
    for (; player.tempoCounter >= 240; player.tempoCounter -= 240) {
      let isOver = true;
      for (let i = 0; i < 16; i++) {
        const index = player.tracks[i] ?? -1;
        const track = this.state.tracks[index];
        if (!track) continue;
        // (a track that was set aside and never opened doesn't keep the sequence going)
        if (track.at >= 0 && this.#step(track, index, player)) this.#stopTrack(player, i);
        else if (track.at >= 0) isOver = false;
      }
      if (isOver) return true;
    }
    player.tempoCounter += player.tempo;
    return false;
  }

  /** A tick of a track. True: it has ended. */
  #step(track: Track, index: number, player: Player): boolean {
    for (const channel of this.#notesOf(track)) {
      if (channel.length > 0) channel.length--;
      if (!channel.isAutoSweep && channel.sweepCounter < channel.sweepLength) channel.sweepCounter++;
    }
    if (track.waitsForNotes) {
      if (track.notes.length) return false;
      track.waitsForNotes = false;
    }
    if (track.wait > 0 && --track.wait > 0) return false;
    const events = this.#assets.sequences.get(assetName(player.archive, player.sequence));
    if (!events) return true;
    // (a sequence that never waits would hang the DS: it ends here)
    for (let i = 0; i < 4096; i++) {
      if (this.#event(track, index, player, events)) return true;
      if (track.wait !== 0 || track.waitsForNotes) return false;
    }
    return true;
  }

  /** The next event of a track. True: it was the last. */
  #event(track: Track, index: number, player: Player, events: Uint8Array): boolean {
    const byte = () => events[track.at++] ?? 0xff;
    const short = () => int16(byte() | (byte() << 8));
    const address = () => byte() | (byte() << 8) | (byte() << 16);
    const variableLength = () => {
      let value = 0;
      for (;;) {
        const next = byte();
        value = (value << 7) | (next & 0x7f);
        if (!(next & 0x80)) return value;
      }
    };
    let code = byte();
    let isSkipped = false;
    if (code === 0xa2) {
      isSkipped = !track.isTrue;
      code = byte();
    }
    // An event's last value can be a random one, or a variable.
    let value: ((usual: () => number) => number) | undefined;
    if (code === 0xa0) {
      code = byte();
      value = () => {
        const low = short();
        return low + ((this.#random() * (short() - low + 1)) >> 16);
      };
    } else if (code === 0xa1) {
      code = byte();
      value = () => this.#variable(player, byte());
    }
    const read = (usual: () => number) => (value ? value(usual) : usual());

    if (code < 0x80) {
      const velocity = byte();
      const length = read(variableLength);
      if (isSkipped) return false;
      const key = clamp(code + track.transpose, 0, 127);
      if (!track.isMuted) this.#startNote(track, index, player, key, velocity, length > 0 ? length : -1);
      track.slideKey = key;
      if (!track.isLegato) {
        track.wait = length;
        track.waitsForNotes = length === 0;
      }
      return false;
    }
    switch (code & 0xf0) {
      case 0x80: {
        const n = read(variableLength);
        if (isSkipped) break;
        if (code === 0x80) track.wait = n;
        else if (code === 0x81) track.program = n;
        break;
      }
      case 0x90: {
        if (code === 0x93) {
          const other = this.state.tracks[player.tracks[byte()] ?? -1];
          const at = address();
          if (isSkipped || !other || other === track) break;
          this.#releaseNotes(other, player, -1);
          other.at = at;
        } else if (code === 0x94 || code === 0x95) {
          const at = address();
          if (isSkipped) break;
          if (code === 0x95) {
            if (track.returns.length >= 3) break;
            track.returns.push({ at: track.at, loops: 0 });
          }
          track.at = at;
        }
        break;
      }
      case 0xb0: {
        const which = byte();
        const n = read(short);
        if (!isSkipped) this.#compute(track, player, code, which, n);
        break;
      }
      case 0xc0:
      case 0xd0: {
        const n = read(byte) & 0xff;
        if (!isSkipped) this.#set(track, player, code, n);
        break;
      }
      case 0xe0: {
        const n = read(short);
        if (isSkipped) break;
        if (code === 0xe0) track.vibrato.delay = n;
        else if (code === 0xe1) player.tempo = n;
        else if (code === 0xe3) track.sweep = n;
        break;
      }
      case 0xf0: {
        if (isSkipped) break;
        if (code === 0xff) return true;
        const back = track.returns.at(-1);
        if (!back) break;
        if (code === 0xfd) {
          track.at = back.at;
          track.returns.pop();
        } else if (code === 0xfc) {
          // (a loop of 0 rounds never ends)
          if (back.loops > 0 && --back.loops === 0) track.returns.pop();
          else track.at = back.at;
        }
        break;
      }
    }
    return false;
  }

  /** The events that set one thing of a track. */
  #set(track: Track, player: Player, code: number, n: number) {
    switch (code) {
      case 0xc0:
        track.pan = n - 64;
        break;
      case 0xc1:
        track.volume = n;
        break;
      case 0xc2:
        player.volume = n;
        break;
      case 0xc3:
        track.transpose = int8(n);
        break;
      case 0xc4:
        track.bend = int8(n);
        break;
      case 0xc5:
        track.bendRange = n;
        break;
      case 0xc6:
        track.priority = n;
        break;
      case 0xc7:
        track.isLegato = n === 0;
        break;
      case 0xc8:
        track.isTied = n !== 0;
        this.#releaseNotes(track, player, -1);
        break;
      case 0xc9:
        track.slideKey = n + track.transpose;
        track.slides = true;
        break;
      case 0xca:
        track.vibrato.depth = n;
        break;
      case 0xcb:
        track.vibrato.speed = n;
        break;
      case 0xcc:
        track.vibrato.target = n;
        break;
      case 0xcd:
        track.vibrato.range = n;
        break;
      case 0xce:
        track.slides = n !== 0;
        break;
      case 0xcf:
        track.slideTime = n;
        break;
      case 0xd0:
        track.attack = n;
        break;
      case 0xd1:
        track.decay = n;
        break;
      case 0xd2:
        track.sustain = n;
        break;
      case 0xd3:
        track.release = n;
        break;
      case 0xd4:
        if (track.returns.length < 3) track.returns.push({ at: track.at, loops: n });
        break;
      case 0xd5:
        track.expression = n;
        break;
    }
  }

  /** The first 16 variables are the player's own, the next 16 everybody's. */
  #variable(player: Player, which: number): number {
    return (which < 16 ? player.variables[which] : this.state.globals[which - 16]) ?? 0;
  }

  #compute(track: Track, player: Player, code: number, which: number, n: number) {
    const old = this.#variable(player, which);
    const store = (value: number) => {
      if (which < 16) player.variables[which] = int16(value);
      else if (which < 32) this.state.globals[which - 16] = int16(value);
    };
    switch (code) {
      case 0xb0:
        return store(n);
      case 0xb1:
        return store(old + n);
      case 0xb2:
        return store(old - n);
      case 0xb3:
        return store(old * n);
      case 0xb4:
        return n === 0 ? undefined : store(Math.trunc(old / n));
      case 0xb5:
        return store(n >= 0 ? old << n : old >> -n);
      case 0xb6: {
        const random = (this.#random() * (Math.abs(n) + 1)) >> 16;
        return store(n < 0 ? -random : random);
      }
      case 0xb8:
        track.isTrue = old === n;
        break;
      case 0xb9:
        track.isTrue = old >= n;
        break;
      case 0xba:
        track.isTrue = old > n;
        break;
      case 0xbb:
        track.isTrue = old <= n;
        break;
      case 0xbc:
        track.isTrue = old < n;
        break;
      case 0xbd:
        track.isTrue = old !== n;
        break;
    }
  }

  /** The driver's own random numbers, 0 to 65535. */
  #random(): number {
    this.state.random = (Math.imul(this.state.random, 1664525) + 1013904223) >>> 0;
    return this.state.random >>> 16;
  }

  // ---- notes and channels

  #startNote(track: Track, index: number, player: Player, key: number, velocity: number, length: number) {
    const tied = track.isTied ? track.notes[0] : undefined;
    let channel = tied === undefined ? undefined : this.state.channels[tied];
    if (channel) {
      channel.key = key;
      channel.velocity = velocity;
    } else {
      const bank = this.#assets.banks.get(assetName(player.archive, player.bank));
      const instrument = bank && instrumentOf(bank, track.program, key);
      if (!bank || !instrument) return;
      const allowed = (CHANNELS_FOR[instrument.type] ?? 0) & (track.channelMask || 0xffff);
      const number = this.#takeChannel(allowed, player.priority + track.priority);
      channel = this.state.channels[number];
      if (!channel) return;
      if (!this.#sound(channel, instrument, player.archive, bank)) return;
      channel.key = key;
      channel.velocity = velocity;
      channel.length = track.isTied ? -1 : length;
      if (instrument.release === 255) {
        channel.length = -1;
        channel.release = decayRate(0);
      }
      channel.track = index;
      track.notes.unshift(number);
    }
    if (track.attack !== 255) channel.attack = attackRate(track.attack);
    if (track.decay !== 255) channel.decay = decayRate(track.decay);
    if (track.sustain !== 255) channel.sustain = track.sustain;
    if (track.release !== 255) channel.release = decayRate(track.release);
    channel.sweep = track.sweep;
    if (track.slides) channel.sweep = int16(channel.sweep + (track.slideKey - key) * 64);
    if (track.slideTime === 0) {
      channel.sweepLength = length;
      channel.isAutoSweep = false;
    } else channel.sweepLength = (track.slideTime * track.slideTime * Math.abs(channel.sweep)) >> 11;
    channel.sweepCounter = 0;
  }

  /** The least important of the allowed channels, taken from its note if it is no more important than the new one; -1: none. */
  #takeChannel(allowed: number, priority: number): number {
    const { channels, locked } = this.state;
    const loudness = ({ next }: Channel) => (next.volume << 4) >> next.shift;
    let best = -1;
    for (const n of SEARCH_ORDER) {
      const a = channels[n];
      if (!a || !(allowed & ~locked & (1 << n))) continue;
      const b = channels[best];
      if (!b || a.priority < b.priority || (a.priority === b.priority && loudness(a) < loudness(b))) best = n;
    }
    const channel = channels[best];
    if (!channel || priority < channel.priority) return -1;
    this.#endNote(channel);
    const { output, isPlaying, sound, position, clocks } = channel;
    // (until it is worked out, a new note counts as loud)
    const next = { ...channel.next, volume: 127, shift: 0 };
    // (the note before it sounds until the next update)
    Object.assign(channel, idleChannel(), {
      output,
      isPlaying,
      sound,
      position,
      clocks,
      next,
      change: "stop",
      priority,
    });
    return best;
  }

  /** Sets a channel up with an instrument's sound. False: the bank doesn't have it. */
  #sound(channel: Channel, instrument: Instrument, archive: ArchiveName, bank: Bank): boolean {
    channel.type = instrument.type;
    channel.timer = SQUARE_TIMER;
    if (instrument.type === PCM) {
      const file = bank.waveArchives[instrument.archive];
      const name = file === undefined ? "" : assetName(archive, file, instrument.wave);
      const wave = this.#assets.waves.get(name);
      if (!wave) {
        channel.priority = 0;
        return false;
      }
      channel.timer = wave.timer;
      channel.nextSound = { type: "wave", name, side: 0 };
    } else if (instrument.type === SQUARE) channel.nextSound = { type: "square", duty: instrument.wave & 7 };
    channel.rootKey = instrument.key;
    channel.attack = attackRate(instrument.attack);
    channel.decay = decayRate(instrument.decay);
    channel.sustain = instrument.sustain;
    channel.release = decayRate(instrument.release & 0x7f);
    channel.startPan = instrument.pan - 64;
    channel.level = SILENCE * 128;
    channel.isActive = true;
    channel.isNew = true;
    return true;
  }

  /** Silences a channel at once. */
  #cut(channel: Channel) {
    this.#endNote(channel);
    channel.priority = 0;
    channel.isActive = false;
    channel.isPlaying = false;
    channel.change = "none";
  }

  /** A channel's note is over: its track forgets it. */
  #endNote(channel: Channel) {
    const track = this.state.tracks[channel.track];
    if (track) track.notes = track.notes.filter((n) => this.state.channels[n] !== channel);
    channel.track = -1;
  }

  /** Hands a track's volume, pitch and pan to its notes, and lets go of those that have lasted long enough. */
  #updateNotes(track: Track, player: Player, mayEnd: boolean) {
    const volume = Math.max(
      -32768,
      squareDecibels(track.volume) + squareDecibels(track.expression) + squareDecibels(player.volume),
    );
    const pitch = track.pitch + ((track.bend * (track.bendRange << 6)) >> 7);
    for (const channel of this.#notesOf(track)) {
      channel.trackFade = player.fade;
      if (channel.phase === RELEASE) continue;
      channel.trackVolume = volume;
      channel.trackPitch = pitch;
      channel.trackPan = clamp(track.pan, -128, 127);
      channel.vibrato = { ...track.vibrato };
      if (channel.length === 0 && mayEnd) {
        channel.priority = 1;
        channel.phase = RELEASE;
      }
    }
  }

  /** What was worked out in the last update reaches the sound hardware in this one. */
  #tellHardware(channel: Channel) {
    if (channel.change === "stop") channel.isPlaying = false;
    if (channel.change === "start") {
      channel.sound = channel.nextSound;
      const wave = channel.sound.type === "wave" ? this.#assets.waves.get(channel.sound.name) : undefined;
      channel.position = -(wave?.delay ?? 1);
      channel.clocks = 0;
      channel.isPlaying = true;
    }
    if (channel.isActive) Object.assign(channel.output, channel.next);
    channel.change = "none";
  }

  /** An update of a note: its envelope, slide and vibrato, and the volume, pitch and pan that come of it all. */
  #shape(channel: Channel) {
    const { next, vibrato } = channel;
    if (channel.isNew) {
      channel.change = "start";
      channel.isNew = false;
    } else if (!channel.isPlaying) return this.#silence(channel);

    let volume =
      squareDecibels(channel.velocity) + this.#envelope(channel) + channel.trackFade + channel.trackVolume;
    let pitch = (channel.key - channel.rootKey) * 64 + this.#slide(channel) + channel.trackPitch;
    let pan = channel.startPan + channel.trackPan;
    const wave = this.#vibrate(channel);
    if (vibrato.target === PITCH) pitch += wave;
    else if (vibrato.target === VOLUME) volume += volume > -32768 ? wave : 0;
    else pan += wave;

    if (channel.phase === RELEASE && volume <= SILENCE) {
      channel.change = "stop";
      return this.#silence(channel);
    }
    const decibels = clamp(volume, SILENCE, 0);
    next.volume = CHANNEL_VOLUME[decibels - SILENCE] ?? 0;
    next.shift = shiftOf(decibels);
    next.timer = timerAt(channel.timer, pitch) & (channel.type === SQUARE ? 0xfffc : 0xffff);
    next.pan = clamp(pan + 64, 0, 127);
  }

  #silence(channel: Channel) {
    this.#endNote(channel);
    channel.priority = 0;
    channel.next.volume = 0;
    channel.isActive = false;
  }

  /** A step of the envelope, in tenths of a decibel. */
  #envelope(channel: Channel): number {
    if (channel.phase === ATTACK) {
      channel.level = -((-channel.level * channel.attack) >> 8);
      if (channel.level === 0) channel.phase = DECAY;
    } else if (channel.phase === DECAY) {
      const sustain = squareDecibels(channel.sustain) * 128;
      channel.level -= channel.decay;
      if (channel.level <= sustain) {
        channel.level = sustain;
        channel.phase = SUSTAIN;
      }
    } else if (channel.phase === RELEASE) channel.level -= channel.release;
    return channel.level >> 7;
  }

  #slide(channel: Channel): number {
    const { sweep, sweepLength, sweepCounter } = channel;
    if (sweep === 0 || sweepCounter >= sweepLength) return 0;
    if (channel.isAutoSweep) channel.sweepCounter++;
    return Math.trunc((sweep * (sweepLength - sweepCounter)) / sweepLength);
  }

  #vibrate(channel: Channel): number {
    const { target, depth, range, delay, speed } = channel.vibrato;
    const isWaiting = channel.vibratoDelay < delay;
    const value = depth && !isWaiting ? sine(channel.vibratoCounter >> 8) * depth * range : 0;
    if (isWaiting) channel.vibratoDelay++;
    else channel.vibratoCounter = (channel.vibratoCounter + (speed << 6)) % 0x8000;
    return Math.floor((value * (target === VOLUME ? 60 : 64)) / 16384);
  }
}
