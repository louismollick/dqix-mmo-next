/**
 * Vocation numbers match the save reader in server/src/save.ts. After
 * Gladiator the order differs from the menu. Guardian is the Hero before the fall.
 */
const VOCATIONS: readonly string[] = [
  "Guardian",
  "Warrior",
  "Priest",
  "Mage",
  "Martial Artist",
  "Thief",
  "Minstrel",
  "Gladiator",
  "Armamentalist",
  "Paladin",
  "Sage",
  "Luminary",
  "Ranger",
];

export const vocationName = (v: number): string => VOCATIONS[v] ?? "";
