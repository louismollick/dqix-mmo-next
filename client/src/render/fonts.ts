/** The player's local font sheets supply metrics, symbols and character names. */
import { readFont } from "@dqix/rom/glyph";

export { ROWS } from "@dqix/rom/glyph";

export type Glyph = {
  /** The character it stands for, or "" for one no other font has (the game's own signs). */
  text: string;
  /** How the game's texts write it: a letter, or a name in brackets. */
  code: string;
  /** How many dots the next letter is to the right, less one. */
  width: number;
  /** Its columns, from the first with ink to the last: bit 0 is the top row. */
  columns: number[];
  /** Where the first of those is, from where the game puts the letter. */
  left: number;
  /** How many dots have ink. */
  ink: number;
};

export type GameFont = {
  glyphs: Glyph[];
  /** The page's font its letters are drawn with, as CSS has it. */
  weight: number;
  family: string;
};

export function readGlyphs(table: Uint8Array, sheet: Uint8Array): Glyph[] {
  return readFont(table, sheet).map((glyph) => ({ ...glyph, text: characterOf(glyph.code) }));
}

/** The game's names for characters that have no letter of their own in it: "<'e>" is é, "<99>" is ”. */
const NAMED: Record<string, string> = {
  tilde: "˜", "C=": "€", ",": ",", ",,": "„", OE: "Œ", oe: "œ", 6: "‘", 9: "’", 66: "“", 99: "”", "--": "—",
  "^!": "¡", "^?": "¿", po: "£", c: "©", femord: "ª", fem: "ª", "<<": "«", ">>": "»", R: "®", degree: "°",
  deg: "°", "+-": "±", 11: '"', "%": "%", 1: "’", "-": "-", "/": "/", "<": "<", ">": ">", "]": "[", x: "×",
  ss: "ß", AE: "Æ", ae: "æ", "c/": "¢", wave: "~", "!": "!", "?": "?", ":": ":", ";": ";", "...": "…",
  DE66: "„", DE99: "“",
}; // biome-ignore format: a table
/** The marks its accented letters are named with, as Unicode adds them to a letter. */
const ACCENTS: Record<string, string> = {
  "`": "\u0300", "'": "\u0301", "^": "\u0302", "~": "\u0303", ":": "\u0308", ",": "\u0327",
}; // biome-ignore format: a table

export function characterOf(name: string): string {
  if (name === "'") return "’";
  if (name.length < 3 || !name.startsWith("<") || !name.endsWith(">")) return name.length === 1 ? name : "";
  const inside = name.slice(1, -1);
  // "_" only says on which side of a wide cell the sign stands
  const known = NAMED[inside] ?? NAMED[inside.replaceAll("_", "")];
  if (known !== undefined) return known;
  const accent = ACCENTS[inside[0] ?? ""];
  return accent && /^.[A-Za-z]$/.test(inside) ? ((inside[1] ?? "") + accent).normalize("NFC") : "";
}
