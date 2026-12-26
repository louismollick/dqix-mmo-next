/**
 * Reads the ROM's sound archives (SDAT): sequences (SSEQ and SSAR), banks of
 * instruments (SBNK), their recordings (SWAR) and streams (STRM).
 */
import { type Rom, view } from "@dqix/rom/rom";
import type { ArchiveName, SoundMessage } from "./messages.ts";
import { DECIBELS } from "./tables.ts";

/** A recording, decoded. `loop` is where it carries on after its last sample; -1: it ends there. */
export type Wave = {
  samples: Int8Array<ArrayBuffer> | Int16Array<ArrayBuffer> | undefined;
  /** Two bytes a sample. */
  wide: boolean;
  length: number;
  loop: number;
  timer: number;
  /** Samples of silence before it: the channel reads ahead, and compressed sound has a header to read. */
  delay: number;
};

/** What an instrument plays for a note. Envelope values are as in the file. */
export type Instrument = {
  type: number;
  wave: number;
  archive: number;
  key: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  pan: number;
};
export const PCM = 1;
export const SQUARE = 2;
export const NOISE = 3;

export type Bank = { bytes: Uint8Array; waveArchives: (number | undefined)[] };
export type StreamInfo = { length: number; timer: number; channels: number };

/** How a sequence of an archive is played: the game reads these with it. */
type SequenceInfo = {
  sequence: number;
  offset: number;
  bank: number;
  volume: number;
  priority: number;
  player: number;
};

const SEQUENCES = 0;
const SEQUENCE_FILES = 1;
const BANKS = 2;
const WAVE_ARCHIVES = 3;
const PLAYERS = 4;
const STREAMS = 7;

export class Archive {
  readonly name: ArchiveName;
  readonly #rom: Rom;
  readonly #start: number;
  readonly #info: DataView;
  readonly #files: DataView;
  /** Bank info by the bank's file number. */
  readonly #bankOf = new Map<number, number>();

  constructor(rom: Rom, name: ArchiveName) {
    this.name = name;
    this.#rom = rom;
    const file = rom.files[rom.paths.get(`data/sound/${name}.sdat`) ?? -1];
    if (!file) throw new Error(`the ROM has no sound archive ${name}`);
    this.#start = file.start;
    const head = view(rom.read(file.start, 0x40));
    this.#info = view(rom.read(file.start + head.getUint32(0x18, true), head.getUint32(0x1c, true)));
    this.#files = view(rom.read(file.start + head.getUint32(0x20, true), head.getUint32(0x24, true)));
    for (const id of this.#ids(BANKS))
      this.#bankOf.set(this.#info.getUint32(this.#record(BANKS, id), true), id);
  }

  /** Where a record is in the info block; 0: there is none. */
  #record(kind: number, id: number): number {
    const list = this.#info.getUint32(8 + kind * 4, true);
    return id < this.#info.getUint32(list, true) ? this.#info.getUint32(list + 4 + id * 4, true) : 0;
  }

  #ids(kind: number): number[] {
    const count = this.#info.getUint32(this.#info.getUint32(8 + kind * 4, true), true);
    return Array.from({ length: count }, (_, id) => id).filter((id) => this.#record(kind, id) !== 0);
  }

  /** The game's song and stream numbers. */
  get songs(): number[] {
    return this.#ids(SEQUENCES);
  }
  get streams(): number[] {
    return this.#ids(STREAMS);
  }

  /** A piece of a file, by its number in the archive. */
  read(file: number, offset = 0, length = this.#files.getUint32(16 + file * 16, true) - offset): Uint8Array {
    return this.#rom.read(this.#start + this.#files.getUint32(12 + file * 16, true) + offset, length);
  }

  song(id: number): SequenceInfo {
    const at = this.#record(SEQUENCES, id);
    if (!at) throw new Error(`no song ${id} in ${this.name}`);
    return this.#sequenceInfo(this.#info.getUint32(at, true), 0, this.#info, at + 4);
  }

  /** The effects of a group; undefined where a number isn't used. */
  effects(group: number): (SequenceInfo | undefined)[] {
    const at = this.#record(SEQUENCE_FILES, group);
    if (!at) throw new Error(`no effects ${group} in ${this.name}`);
    const file = this.#info.getUint32(at, true);
    const v = view(this.read(file));
    return Array.from({ length: v.getUint32(0x1c, true) }, (_, i) => {
      const entry = 0x20 + i * 12;
      const offset = v.getUint32(entry, true);
      return offset === 0xffffffff ? undefined : this.#sequenceInfo(file, offset, v, entry + 4);
    });
  }

  #sequenceInfo(sequence: number, offset: number, v: DataView, at: number): SequenceInfo {
    return {
      sequence,
      offset,
      bank: this.#info.getUint32(this.#record(BANKS, v.getUint16(at, true)), true),
      volume: v.getUint8(at + 2),
      priority: v.getUint8(at + 3),
      player: v.getUint8(at + 5),
    };
  }

  /** What the game sends to play a sequence on one of the driver's players. */
  start(info: SequenceInfo, player: number): SoundMessage[] {
    const { sequence, offset, bank } = info;
    const messages: SoundMessage[] = [{ type: "start", player, archive: this.name, sequence, offset, bank }];
    const record = this.#record(PLAYERS, info.player);
    const channels = record ? this.#info.getUint16(record + 2, true) : 0;
    if (channels) messages.push({ type: "trackChannels", player, tracks: 0xffff, channels });
    messages.push(
      { type: "player", player, parameter: "priority", value: info.priority },
      { type: "player", player, parameter: "fade", value: DECIBELS[info.volume] ?? 0 },
    );
    return messages;
  }

  /** A sequence file's events, without what comes before them. */
  sequence(file: number): Uint8Array {
    const bytes = this.read(file);
    return bytes.slice(view(bytes).getUint32(0x18, true));
  }

  bank(file: number): Bank {
    const at = this.#record(BANKS, this.#bankOf.get(file) ?? -1);
    const waveArchives = [0, 1, 2, 3].map((slot) => {
      const id = this.#info.getUint16(at + 4 + slot * 2, true);
      const record = id === 0xffff ? 0 : this.#record(WAVE_ARCHIVES, id);
      return record ? this.#info.getUint32(record, true) & 0xffffff : undefined;
    });
    return { bytes: this.read(file).slice(), waveArchives };
  }

  /** A recording of a wave archive; undefined if it has none by that number. Its samples are only read on request. */
  wave(file: number, index: number, withSamples: boolean): Wave | undefined {
    const head = view(this.read(file, 0x38, 8 + index * 4));
    if (index >= head.getUint32(0, true)) return undefined;
    const at = head.getUint32(4 + index * 4, true);
    const v = view(this.read(file, at, 12));
    const format = v.getUint8(0);
    const start = v.getUint16(6, true) * 4;
    const size = start + v.getUint32(8, true) * 4;
    const count = (bytes: number) => (format === 0 ? bytes : format === 1 ? bytes / 2 : (bytes - 4) * 2);
    return {
      samples: withSamples ? decode(this.read(file, at + 12, size), format) : undefined,
      wide: format !== 0,
      length: count(size),
      loop: v.getUint8(1) ? count(start) : -1,
      timer: v.getUint16(4, true),
      delay: format === 2 ? 11 : 3,
    };
  }

  /** The file of a stream, by the number the game knows it by. */
  streamFile(id: number): number {
    return this.#info.getUint32(this.#record(STREAMS, id), true);
  }

  /** The game's streams are all plain 8-bit, one block per side: anything else is refused. */
  streamInfo(file: number): StreamInfo {
    const v = view(this.read(file, 0x18, 0x28));
    if (v.getUint8(0) !== 0 || v.getUint32(0x14, true) !== 1) throw new Error("a stream of another kind");
    return { length: v.getUint32(0xc, true), timer: v.getUint16(6, true) * 32, channels: v.getUint8(2) };
  }

  /** Samples of one side of a stream. */
  streamPart(file: number, side: number, at: number, length: number): Int8Array {
    const v = view(this.read(file, 0x18, 0x28));
    const count = Math.max(0, Math.min(length, v.getUint32(0xc, true) - at));
    return new Int8Array(
      this.read(file, v.getUint32(0x10, true) + side * v.getUint32(0x18, true) + at, count),
    );
  }
}

/** The instrument a bank has for a note of a program. */
export function instrumentOf(bank: Bank, program: number, key: number): Instrument | undefined {
  const v = view(bank.bytes);
  if (program >= v.getUint32(0x38, true)) return undefined;
  const entry = v.getUint32(0x3c + program * 4, true);
  const type = entry & 0xff;
  const at = entry >>> 8;
  if (type === 16) {
    const lowest = v.getUint8(at);
    if (key < lowest || key > v.getUint8(at + 1)) return undefined;
    const drum = at + 2 + (key - lowest) * 12;
    return readInstrument(v, v.getUint16(drum, true), drum + 2);
  }
  if (type === 17) {
    for (let i = 0; i < 8; i++) {
      if (key > v.getUint8(at + i)) continue;
      const split = at + 8 + i * 12;
      return readInstrument(v, v.getUint16(split, true), split + 2);
    }
    return undefined;
  }
  return type >= PCM && type <= NOISE ? readInstrument(v, type, at) : undefined;
}

function readInstrument(v: DataView, type: number, at: number): Instrument {
  return {
    type,
    wave: v.getUint16(at, true),
    archive: v.getUint16(at + 2, true),
    key: v.getUint8(at + 4),
    attack: v.getUint8(at + 5),
    decay: v.getUint8(at + 6),
    sustain: v.getUint8(at + 7),
    release: v.getUint8(at + 8),
    pan: v.getUint8(at + 9),
  };
}

/** Every recording a bank uses, as [slot of its wave archive, number], each once. */
export function wavesOf(bank: Bank): [slot: number, wave: number][] {
  const v = view(bank.bytes);
  const found = new Set<number>();
  const add = (i: Instrument | undefined) => {
    if (i?.type === PCM) found.add(i.archive * 65536 + i.wave);
  };
  for (let program = 0; program < v.getUint32(0x38, true); program++) {
    const entry = v.getUint32(0x3c + program * 4, true);
    const keys = (entry & 0xff) >= 16 ? 128 : 1;
    for (let key = 0; key < keys; key++) add(instrumentOf(bank, program, key));
  }
  return [...found].map((n) => [n >>> 16, n & 0xffff]);
}

/** GBATEK's recipe for the step sizes of IMA ADPCM. */
const STEPS = (() => {
  const steps: number[] = [];
  for (let i = 0, x = 0x776d2; i < 89; i++, x += Math.floor(x / 10)) steps.push(x >> 16);
  steps[3] = 0xa;
  steps[4] = 0xb;
  steps[88] = 0x7fff;
  return steps;
})();
const STEP_CHANGES = [-1, -1, -1, -1, 2, 4, 6, 8];

/** Samples as the DS's channels play them: 8 bits, 16 bits, or 4 with a header (IMA ADPCM). */
export function decode(bytes: Uint8Array, format: number): Int8Array<ArrayBuffer> | Int16Array<ArrayBuffer> {
  if (format === 0) return new Int8Array(bytes);
  const v = view(bytes);
  if (format === 1) return Int16Array.from({ length: bytes.length >> 1 }, (_, i) => v.getInt16(i * 2, true));
  const samples = new Int16Array(Math.max(0, bytes.length - 4) * 2);
  let value = Math.max(v.getInt16(0, true), -0x7fff);
  let index = Math.min(v.getUint8(2) & 0x7f, 88);
  for (let i = 0; i < samples.length; i++) {
    const nibble = ((bytes[4 + (i >> 1)] ?? 0) >> ((i & 1) * 4)) & 15;
    const step = STEPS[index] ?? 0;
    let change = step >> 3;
    if (nibble & 1) change += step >> 2;
    if (nibble & 2) change += step >> 1;
    if (nibble & 4) change += step;
    value = nibble & 8 ? Math.max(value - change, -0x7fff) : Math.min(value + change, 0x7fff);
    index = Math.min(Math.max(index + (STEP_CHANGES[nibble & 7] ?? 0), 0), 88);
    samples[i] = value;
  }
  return samples;
}
