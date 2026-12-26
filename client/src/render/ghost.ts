import { PALETTES } from "@dqix/wire/ghost";
import type { DisplayGhost as Ghost } from "@dqix/wire/stream";
import { Geometry } from "./geometry.ts";
import type { Gl } from "./gl.ts";
import { Region } from "./memory.ts";
import { Textures } from "./textures.ts";

/** Each slot owns its geometry state and texture cache. Its bank already
 * uses logical addresses, independent of both consoles' bank assignments. */
export class GhostModel {
  private readonly geometry = new Geometry();
  readonly polygons = this.geometry.polygons;
  readonly banks = new Region(PALETTES + 6 * 0x4000);
  readonly textures: Textures;
  now = 0;
  private previous?: Ghost;

  constructor(gl: Gl) {
    this.textures = new Textures(gl, this);
  }

  textureSlots() {
    return [0, 0x20000, 0x40000, 0x60000];
  }

  texturePaletteSlots() {
    return [PALETTES, 0x84000, 0x88000, 0x8c000, 0x90000, 0x94000];
  }

  show(ghost: Ghost) {
    if (ghost === this.previous) return false;
    if (ghost.drawing !== this.previous?.drawing || ghost.lists !== this.previous.lists)
      this.geometry.run(ghost);
    if (ghost.textures !== this.previous?.textures) {
      this.now++;
      if (this.previous)
        for (const [at, bytes] of this.previous.textures)
          if (bytes !== ghost.textures.get(at)) this.banks.write(at, new Uint8Array(bytes.length), this.now);
      for (const [at, bytes] of ghost.textures) this.banks.write(at, bytes, this.now);
    }
    this.previous = ghost;
    return true;
  }
}
