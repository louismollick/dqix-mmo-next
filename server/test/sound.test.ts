/** Requires DQIX_ROM and a game build. The batch test uses the debug exports. */
import { describe, expect, test } from "bun:test";
import { Console, loadProgram } from "../src/console.ts";
import { Sound } from "../src/sound.ts";

const path = process.env.DQIX_ROM;

describe.skipIf(!path)("the game's sound on the server", () => {
  const program = path && loadProgram(path, "");

  /** What the game sends to play a jingle on player 3. */
  function playJingle() {
    if (!program) throw new Error("no ROM");
    const loader = program.sounds;
    const sound = new Sound(loader);
    const { sequence, offset, bank } = loader.archive("bgm").song(51);
    sound.frame();
    sound.command(0x02, Int32Array.of(3, 0, sequence, offset, bank));
    sound.command(0x06, Int32Array.of(3, 6, -50, 2));
    sound.command(0x03, Int32Array.of(3));
    expect(sound.messages).toEqual([
      { type: "prepare", player: 3, archive: "bgm", sequence, offset, bank },
      { type: "player", player: 3, parameter: "fade", value: -50 },
      { type: "startPrepared", player: 3 },
    ]);
    return { sound, loader };
  }
  function framesLeft(sound: Sound) {
    let frames = 0;
    for (; sound.playing !== 0 && frames < 1000; frames++) sound.frame();
    return frames;
  }

  test("the game learns when a jingle is over", () => {
    const { sound } = playJingle();
    expect(sound.playing).toBe(1 << 3);
    expect(framesLeft(sound)).toBe(339); // 5.67 seconds
    expect(sound.messages).toEqual([]);
  });

  test("a restored game goes on at the same place", () => {
    const { sound, loader } = playJingle();
    for (let i = 0; i < 100; i++) sound.frame();
    const restored = new Sound(loader);
    restored.state = JSON.parse(JSON.stringify(sound.state));
    expect(restored.messages.map((m) => m.type)).toEqual(["state"]);
    expect(framesLeft(restored)).toBe(framesLeft(sound));
  });

  const debug =
    program && WebAssembly.Module.exports(program.code).some((e) => e.name === "QueueSoundCommand_020d217c");

  test.skipIf(!debug)("a full batch flushes in order and a checkpoint retains the next command", () => {
    if (!program) throw new Error("Missing debug program");
    const c = new Console(program, { bootTime: 0 });
    const commands = (console: Console) =>
      console.game as typeof console.game & {
        QueueSoundCommand_020d217c(id: number, a: number, b: number, c: number, d: number): void;
        UpdateSound_020bbd9c(): void;
      };
    // Let the game initialize sound before submitting commands between frames.
    for (let i = 0; i < 120; i++) c.frame({ buttons: 0 });
    const chip = commands(c);
    const batch = Array.from({ length: 256 }, (_, i) => ({ type: "masterVolume" as const, volume: i % 127 }));
    for (const { volume } of batch) chip.QueueSoundCommand_020d217c(0x17, volume, 0, 0, 0);
    expect(c.sound.messages).toEqual([]);
    chip.QueueSoundCommand_020d217c(0x15, 3, 64, 0, 0);
    expect(c.sound.messages).toEqual(batch);

    const restored = c.copy();
    expect(restored.sound.messages.map((m) => m.type)).toEqual(["state"]);
    for (const game of [c, restored]) {
      game.sound.frame();
      commands(game).UpdateSound_020bbd9c();
      commands(game).UpdateSound_020bbd9c();
      expect(game.sound.messages).toEqual([{ type: "channelPan", channels: 3, pan: 64 }]);
    }
    expect(restored.sound.state).toEqual(c.sound.state);
  });
});
