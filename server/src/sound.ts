/**
 * The sound of one running game. It turns the commands the game sends (see
 * game/host/sound.cpp) into messages for the client, and also plays them
 * itself, without samples. That silent player is how the game learns that a
 * jingle is over, whether or not anybody listens, and it is the snapshot a
 * client gets that joins late.
 */
import { CLOCKS_PER_UPDATE, Driver, type DriverState } from "@dqix/sound/driver";
import type { Loader } from "@dqix/sound/load";
import type { ArchiveName, SoundMessage } from "@dqix/sound/messages";

const ARCHIVES: readonly ArchiveName[] = ["bgm", "se_btl", "se_norm"];
/** Half of host.h's CYCLES_PER_FRAME: the channels' clock runs at half the bus clock. */
const CLOCKS_PER_FRAME = 280095;

export type SoundState = { driver: DriverState; untilUpdate: number };

export class Sound {
  /** What the client has to be told since the frame started. */
  messages: SoundMessage[] = [];
  readonly #loader: Loader;
  readonly #driver: Driver;
  #untilUpdate = 0;

  /** `loader` only needs to read without samples, and all games can share it. */
  constructor(loader: Loader) {
    this.#loader = loader;
    this.#driver = new Driver(loader.assets);
  }

  /** The players whose sequence hasn't ended, a bit each. */
  get playing(): number {
    return this.#driver.playing;
  }

  /** Everything that sounds now. As `{ type: "state", state: state.driver }` it is what a new client hears first. */
  get state(): SoundState {
    return structuredClone({ driver: this.#driver.state, untilUpdate: this.#untilUpdate });
  }

  set state({ driver, untilUpdate }: SoundState) {
    const message = { type: "state", state: structuredClone(driver) } as const;
    this.#loader.load(message);
    this.#driver.receive(message);
    this.#untilUpdate = untilUpdate;
    // Whoever listens hears something else from now on.
    this.messages = [{ type: "state", state: driver }];
  }

  /** A frame passes. */
  frame() {
    this.messages = [];
    this.#untilUpdate -= CLOCKS_PER_FRAME;
    for (; this.#untilUpdate < 0; this.#untilUpdate += CLOCKS_PER_UPDATE) {
      this.#driver.update();
      this.#driver.advance(CLOCKS_PER_UPDATE);
    }
  }

  /** A command of the game, with its arguments as in sound.cpp. */
  command(id: number, a: Int32Array) {
    const message = this.#messageOf(id, a);
    if (!message) return;
    this.#loader.load(message);
    this.#driver.receive(message);
    this.messages.push(message);
  }

  #messageOf(id: number, args: Int32Array): SoundMessage | undefined {
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0, h = 0] = args;
    switch (id) {
      case 0x00:
      case 0x02: {
        const type = id === 0 ? "start" : "prepare";
        return { type, player: a, archive: archiveOf(b), sequence: c, offset: d, bank: e };
      }
      case 0x01:
        return { type: "stop", player: a };
      case 0x03:
        return { type: "startPrepared", player: a };
      case 0x04:
        return { type: "pause", player: a, paused: b !== 0 };
      case 0x06:
        if (b === 4) return { type: "player", player: a, parameter: "priority", value: c & 0xff };
        if (b === 6) return { type: "player", player: a, parameter: "fade", value: (c << 16) >> 16 };
        break;
      case 0x07:
        if (c === 0xc) return { type: "trackPitch", player: a & 0xff, tracks: b, pitch: (d << 16) >> 16 };
        break;
      case 0x09:
        return { type: "trackChannels", player: a, tracks: b, channels: c };
      case 0x0d:
        return a ? { type: "stopChannels", channels: a } : undefined;
      case 0x14:
        return { type: "channelVolume", channels: a, volume: b, shift: c };
      case 0x15:
        return { type: "channelPan", channels: a, pan: b };
      case 0x17:
        return { type: "masterVolume", volume: a };
      case 0x19: // where the mixer's output goes: only matters to captures
      case 0x1d: // retained builds still announce ARM7 shared memory
        return undefined;
      case 0x1a:
        return { type: "lock", channels: a };
      case 0x1b:
        return { type: "unlock", channels: a };
      case 0x100: {
        // All of the game's streams are in the music archive.
        const stream = this.#loader.archive("bgm").streamFile(b);
        const side = c === 0 ? 0 : 1;
        return {
          type: "stream",
          channel: a,
          archive: "bgm",
          stream,
          side,
          at: d,
          timer: e,
          volume: f,
          shift: g,
          pan: h,
        };
      }
      case 0x101: {
        const archive = archiveOf(a);
        const file = c < 0 ? b : this.#loader.archive(archive).bank(b).waveArchives[c];
        return file === undefined ? undefined : { type: "unload", archive, file };
      }
    }
    console.warn(`a sound command nobody knows: ${id.toString(16)}`, a, b, c, d);
  }
}

function archiveOf(index: number): ArchiveName {
  const name = ARCHIVES[index];
  if (!name) throw new Error(`no sound archive ${index}`);
  return name;
}
