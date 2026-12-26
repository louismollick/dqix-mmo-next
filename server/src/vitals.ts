import { latin1 } from "@dqix/rom/rom";
import type { MemberVitals, PartyVitals } from "@dqix/wire/vitals";
import type { Console } from "./console.ts";

const STATE = 0x020f33d8;
const ORDER = 0x020f8af5;
const PLACE = 0x020fb3f0;
const MESSAGE_WINDOW = 0x0210781c;

// The local Hero already has a slot while a Visit is rebuilding the roster.
export function heroSlot(view: DataView) {
  return view.getUint32(STATE + 0x3ac, true);
}

/** The Enhanced status window. No party before a map loads, during field dialogue or mid-rebuild. */
export function readVitals({ memory, view }: Console, includeDialogue = false): PartyVitals | null {
  const byte = (at: number) => view.getUint8(at);
  const half = (at: number) => view.getUint16(at, true);
  const word = (at: number) => view.getUint32(at, true);
  const pointer = (at: number, size: number) => {
    const p = word(at);
    return p >= 0x02000000 && p + size <= 0x02400000 ? p : 0;
  };
  const count = byte(ORDER + 4);
  if (!half(PLACE) || count < 1 || count > 4) return null;

  // The battle overlay also stays loaded outdoors. Only a running encounter has a BattleScene.
  const resources = pointer(STATE, 0x371c);
  const manager = resources && pointer(resources + 0x3718, 0x6b0);
  const battle = manager && pointer(manager + 0x6ac, 0x780c);
  const message = pointer(MESSAGE_WINDOW, 0x9a4);
  const talking = message !== 0 && word(message + 0x9a0) !== 0;
  if (!battle && talking && !includeDialogue) return null;

  // PositionPartyMemberPanels expands the panel taking commands. The selected ID alone
  // would leave the cursor on the last member through the attacks and results.
  let choosing = -1;
  if (battle && !talking) {
    for (let i = 0; i < 4; i++) {
      const panel = battle + 0x3760 + 0x958 + i * 0x448;
      if (byte(panel + 0x24) & 4) choosing = word(panel + 0x4c);
    }
  }

  const records: number[] = [];
  for (let i = 0; i < 4; i++) {
    const at = STATE + 0x474 + i * 0x964;
    const id = half(at + 0x568);
    if (id >= 4) continue;
    if (records[id]) return null;
    records[id] = at;
  }

  const hero = heroSlot(view);
  const members: MemberVitals[] = [];
  for (let i = 0; i < count; i++) {
    const id = byte(ORDER + i);
    const at = records[id];
    if (!at || members.some((m) => m.id === id)) return null;
    const bytes = memory.subarray(at + 0x3c, at + 0x48);
    const end = bytes.indexOf(0);
    const text = end < 0 ? bytes : bytes.subarray(0, end);
    if (text.some((c) => c < 32 || (c >= 127 && c < 160))) return null;
    const name = latin1(text).trim();
    const vocation = word(at + 0x950);
    if (!name || vocation >= 13) return null;
    const level = half(at + 0x16c + 2 * vocation);

    // Field totals wait for the battle to end. A nonzero battle maximum marks live stats.
    const live = battle && half(at + 0x98) > 0;
    const current = at + (live ? 0x94 : 0x1c);
    const maximum = at + (live ? 0x98 : 0x6c);
    const hp = half(current);
    const mp = half(current + 2);
    const hpMax = half(maximum);
    const mpMax = half(maximum + 2);
    if (level < 1 || level > 99 || !hpMax || hpMax > 9999 || mpMax > 9999 || hp > hpMax || mp > mpMax)
      return null;
    members.push({ id, hero: id === hero, name, vocation, level, hp, hpMax, mp, mpMax });
  }
  if (!members.some((m) => m.hero)) return null;
  return { members, battle: !!battle, active: members.findIndex((m) => m.id === choosing) };
}
