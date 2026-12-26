import { Console } from "../src/console.ts";

// Live games can omit an unresolved model. Tests must notice even when
// the picture isn't inspected. Let the game finish its tick first.
const frame = Console.prototype.frame;
Console.prototype.frame = function (...args) {
  frame.apply(this, args);
  if (this.models.program.missingArt) throw Error("Missing art");
};
