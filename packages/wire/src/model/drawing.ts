import type { ArtReader } from "../art.ts";
import { MODEL, type ModelResource, readModel } from "../model.ts";
import { DRAW_FROM_MEMORY, MAX_DRAWING, type Scene } from "../picture.ts";
import { ModelPlayer } from "./player.ts";

type Loaded = { ref: ModelResource; data: Uint8Array<ArrayBuffer> };

function same(a: ModelResource, b: ModelResource) {
  return (
    a.file === b.file &&
    a.member === b.member &&
    a.part === b.part &&
    a.offset === b.offset &&
    a.length === b.length &&
    a.changes.length === b.changes.length &&
    a.changes.every((v, i) => v === b.changes[i])
  );
}

/** A placement or a restore can continue from the last model's matrix. Walk
 * the list in display order, replaying only the commands outside each model. */
export class ModelDrawing {
  readonly #resources = new Map<number, Loaded>();
  readonly #player = new ModelPlayer((id) => this.#resources.get(id)?.data);
  readonly #shifts: { at: number; delta: number }[] = [];
  constructor(private readonly art: ArtReader) {}
  expand(raw: Uint32Array, mesh: (address: number, data: Uint8Array<ArrayBuffer>) => void) {
    this.#shifts.length = 0;
    let out: Uint32Array | undefined;
    let from = 0,
      to = 0;
    const used = new Set<number>();
    const load = (id: number, ref: ModelResource) => {
      const cached = this.#resources.get(id);
      if (!cached || !same(cached.ref, ref)) this.#resources.set(id, { ref, data: this.art.model(ref) });
      used.add(id);
    };
    for (let at = 0; at < raw.length; ) {
      const header = raw[at] ?? 0;
      if ((header & 255) !== MODEL) {
        this.#player.command(raw, at);
        at += 1 + (header >>> 8);
        continue;
      }
      out ??= new Uint32Array(MAX_DRAWING);
      out.set(raw.subarray(from, at), to);
      to += at - from;
      const record = readModel(raw, at, load);
      const data = this.#resources.get(record.model)?.data;
      if (!data) throw Error("Missing model");
      const words = this.#player.words(record);
      for (let i = 0; i < words.length; ) {
        const command = words[i] ?? 0;
        if ((command & 255) === DRAW_FROM_MEMORY) {
          const address = words[i + 1] ?? 0,
            size = words[i + 2] ?? 0,
            offset = address - record.model;
          if (offset < 0 || offset + size > data.length) throw Error("Invalid model mesh");
          mesh(address, data.subarray(offset, offset + size));
        }
        i += 1 + (command >>> 8);
      }
      out.set(words, to);
      to += words.length;
      at = from = record.end;
      this.#shifts.push({ at, delta: to - at });
    }
    for (const id of this.#resources.keys()) if (!used.has(id)) this.#resources.delete(id);
    if (!out) return raw;
    out.set(raw.subarray(from), to);
    return out.subarray(0, to + raw.length - from);
  }
  scene(scene: Scene): Scene {
    if (!scene.hero || !this.#shifts.length) return scene;
    const adjust = (offset: number) => offset + (this.#shifts.findLast((s) => s.at <= offset)?.delta ?? 0);
    return { ...scene, hero: [adjust(scene.hero[0]), adjust(scene.hero[1])] };
  }
}
