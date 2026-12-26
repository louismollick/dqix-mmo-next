import type { SocialAction } from "./social.ts";

export type Opening = "before" | "after" | "offering" | "descent";

/** The server answers with binary pictures and, after "online", social events as JSON. */
export type ClientMessage =
  | SocialAction
  | { type: "skip"; stage: Opening }
  /** The buttons held now (as in the server's BUTTONS) and the pen on the lower screen. Numbered from 1. */
  | { type: "input"; number: number; buttons: number; touch?: { x: number; y: number } }
  /** The client can be heard again: it needs to know everything that sounds now. */
  | { type: "listen" }
  | { type: "heartbeat" };

// Bump when an older reader cannot decode the plain stream, including
// new references into palettes derived locally from the cartridge.
export const DISPLAY_VERSION = "4";

/** How long a frame of the game takes, in milliseconds: the DS's 560,190 cycles at 33.513982 MHz. */
export const FRAME_MS = 560190 / 33513.982;
