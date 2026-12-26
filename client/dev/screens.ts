/** The DS's two screens as the DS shows them, 256 x 192 each: to compare the renderer with another one. */
import type { Drawing } from "@dqix/wire/model/drawing";
import type { Picture } from "@dqix/wire/picture";
import type { Update } from "@dqix/wire/stream";
import { Composer } from "../src/render/compose.ts";
import { FlatChip } from "../src/render/flat.ts";
import { Geometry } from "../src/render/geometry.ts";
import type { Gl } from "../src/render/gl.ts";
import { Memory } from "../src/render/memory.ts";
import { World } from "../src/render/world.ts";

const PLAIN = { scale: 1, side: 0, isNarrow: false, isSnapped: true };

/** Top screen, then bottom screen: red, green, blue, alpha bytes, from the top left. */
export function drawScreens(
  gl: Gl,
  picture: Picture & Drawing & Pick<Update, "textures" | "guests">,
): Uint8Array {
  const memory = new Memory();
  memory.load(picture.memory);
  memory.textures = picture.textures;
  const world = new World(gl, memory);
  world.textures.bind(picture.textures);
  world.showGuests(picture.guests);
  world.draw(new Geometry().run(picture), PLAIN);
  const out = new Uint8Array(256 * 384 * 4);
  for (const chip of [memory.main, memory.second]) {
    const isMain = chip === memory.main;
    const flat = new FlatChip(memory, chip).draw();
    const screen = new Composer(gl).compose(flat, isMain ? world.texture : null, PLAIN);
    const pixels = new Uint8Array(256 * 192 * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, screen.framebuffer);
    gl.readPixels(0, 0, 256, 192, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const top = isMain === memory.mainOnTop ? 0 : 192;
    for (let y = 0; y < 192; y++)
      out.set(pixels.subarray((191 - y) * 1024, (192 - y) * 1024), (top + y) * 1024);
  }
  return out;
}
