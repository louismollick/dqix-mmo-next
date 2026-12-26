import { BUTTONS, type Console } from "../src/console.ts";
import { crc32, resumeSlot, SLOT } from "../src/save.ts";
import type { Visit } from "../src/visit.ts";

/** The battle recap has opened the skill list and accepts edits. */
export function skillListOpen(c: Console) {
  const word = (at: number) => c.view.getUint32(at, true);
  const manager = word(word(0x020f33d8) + 0x3718);
  const scene = manager && word(manager + 0x6ac);
  if (!scene || word(scene + 0xea8) !== 9 || word(scene + 0xeac) !== 8) return false;
  const windows = word(scene + 0x5574);
  return !!windows && c.memory[windows + 0x63c] === 1;
}

/** Resume near the entrance on the reference party's first legacy map. */
export function atGrotto(save: Uint8Array): Buffer {
  return warp(save, 20041, 51241, 17449, -66191);
}

export function atRegularGrotto(save: Uint8Array): Buffer {
  return warp(save, 20023, -400179, 12861, 121569);
}

function warp(save: Uint8Array, map: number, x: number, y: number, z: number) {
  const copy = Buffer.from(save);
  const slot = copy.subarray(SLOT);
  slot[20] = 1;
  slot.writeUInt32LE(crc32(slot.subarray(20, 36)), 16);
  slot.writeUInt16LE(map, 11476);
  slot.writeUInt16LE(map, 27104);
  slot.writeUInt16LE(0, 27106);
  slot.writeInt32LE(x, 27108);
  slot.writeInt32LE(y, 27112);
  slot.writeInt32LE(z, 27116);
  slot.writeUInt32LE(crc32(slot.subarray(136, 28644)), 132);
  return copy;
}

// Give the reference Heroes enough strength, resilience and HP to defeat
// the boss with a single attacker. Preserve all unrelated packed fields.
export function bossReady(save: Uint8Array) {
  const copy = Buffer.from(save);
  const offset = resumeSlot(save);
  if (offset === null) throw new Error("Missing save");
  const slot = copy.subarray(offset);
  const hero = 136 + 572 * slot.readUInt8(7572);
  const bonuses = hero + 0x58 + 12 * slot.readUInt32LE(hero + 0x50);
  function set(at: number, shift: number, value: number) {
    const packed = (slot.readUInt32LE(at) & ~(1023 << shift)) | (value << shift);
    slot.writeUInt32LE(packed >>> 0, at);
  }
  set(bonuses, 0, 560);
  set(bonuses, 20, 570);
  set(bonuses + 8, 10, 250);
  set(hero + 0x154, 10, 900);
  slot.writeUInt32LE(crc32(slot.subarray(136, 28644)), 132);
  return copy;
}

export function approachBoss(group: Visit) {
  const { a, up, down } = BUTTONS;
  function move(frames: number, buttons = 0, hostOnly = false) {
    for (let i = 0; i < frames; i++)
      group.advance(
        Array.from({ length: 4 }, (_, slot) => ({ buttons: hostOnly && slot !== 0 ? 0 : buttons })),
      );
  }
  move(600);
  move(115, down);
  move(235);
  // Open the first map on the host. Both enter and approach the boss.
  for (const key of [BUTTONS.x, a, down, down, a, a, a, a]) {
    move(4, key, true);
    move(key === a ? 134 : 25);
  }
  move(120);
  move(36, up);
  move(100);
  for (let i = 0; i < 3; i++) {
    move(4, a);
    move(134);
  }
  move(200);
  move(300, up);
  move(80);
  for (let i = 0; i < 600; i++) move(1, i % 20 < 4 ? a : 0);
}
