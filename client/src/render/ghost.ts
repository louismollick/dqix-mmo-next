import type { DisplayGhost as Ghost } from "@dqix/wire/stream";
import { Geometry } from "./geometry.ts";
import type { Gl } from "./gl.ts";

import { Textures } from "./textures.ts";

/** Replacing field actors never changes a queued actor's bindings. */
export class GhostModel {
  private readonly geometry = new Geometry();
  readonly polygons = this.geometry.polygons;
  readonly textures: Textures;
  private previous?: Ghost;
  constructor(gl: Gl) {
    this.textures = new Textures(gl);
  }

  show(ghost: Ghost) {
    if (ghost === this.previous) return false;
    if (ghost.drawing !== this.previous?.drawing || ghost.lists !== this.previous.lists)
      this.geometry.run(ghost);
    this.textures.bind(ghost.textures);
    this.previous = ghost;
    return true;
  }
}
