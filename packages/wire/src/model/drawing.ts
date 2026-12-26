import type { ArtReader } from "../art.ts";
import { MODEL, type ModelRecord, type ModelResource, readModel } from "../model.ts";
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

export type ModelDraw = { record: ModelRecord; resources: ReadonlyMap<number, Uint8Array> };
export type Drawing = {
  drawing: Uint32Array;
  lists: ReadonlyMap<number, Uint8Array>;
  /** MODEL commands by word offset in drawing. A handle can change even within one picture. */
  models: ReadonlyMap<number, ModelDraw>;
};

export function drawingRange({ drawing, lists, models }: Drawing, begin: number, end: number): Drawing {
  const part = new Map<number, ModelDraw>();
  for (const [at, model] of models) if (at >= begin && at < end) part.set(at - begin, model);
  return { drawing: drawing.subarray(begin, end), lists, models: part };
}

/** Reuse immutable resource bytes across adjacent pictures, never just by address. */
export class ModelResources {
  #previous = new Map<number, Loaded[]>();
  constructor(private readonly art: Pick<ArtReader, "model">) {}

  resolve(drawing: Uint32Array) {
    const models = new Map<number, ModelDraw>();
    const current = new Map<number, Loaded[]>();
    for (let at = 0; at < drawing.length; ) {
      const header = drawing[at] ?? 0;
      if ((header & 255) === MODEL) {
        const resources = new Map<number, Uint8Array>();
        const record = readModel(drawing, at, (id, ref) => {
          const versions = current.get(id) ?? [];
          const matches = (entry: Loaded) => same(entry.ref, ref);
          let entry = versions.find(matches);
          if (!entry) {
            entry = this.#previous.get(id)?.find(matches) ?? { ref, data: this.art.model(ref) };
            versions.push(entry);
            current.set(id, versions);
          }
          resources.set(id, entry.data);
        });
        models.set(at, { record, resources });
      }
      at += 1 + (header >>> 8);
    }
    this.#previous = current;
    return models;
  }
}

/** The story oracle hashes the historical word stream, including cached mesh addresses. */
export class ModelDrawing {
  #resources: ModelDraw["resources"] | undefined;
  readonly #player = new ModelPlayer((id) => this.#resources?.get(id));
  readonly #lists = new Map<number, Uint8Array>();

  expand({ drawing: raw, models, scene, lists }: Drawing & { scene: Scene }) {
    const out = new Uint32Array(MAX_DRAWING);
    let from = 0,
      to = 0,
      begin = 0,
      end = 0;
    for (const [id, bytes] of lists) this.#lists.set(id, bytes);
    for (let at = 0; at < raw.length; ) {
      if (at === scene.hero?.[0]) begin = to + at - from;
      if (at === scene.hero?.[1]) end = to + at - from;
      const header = raw[at] ?? 0;
      if ((header & 255) !== MODEL) {
        this.#player.command(raw, at);
        at += 1 + (header >>> 8);
        continue;
      }
      out.set(raw.subarray(from, at), to);
      to += at - from;
      const model = models.get(at);
      if (!model) throw Error("Missing model");
      const { record, resources } = model;
      this.#resources = resources;
      const data = resources.get(record.model);
      if (!data) throw Error("Missing model bytes");
      const words = this.#player.words(record);
      for (let i = 0; i < words.length; ) {
        const command = words[i] ?? 0;
        if ((command & 255) === DRAW_FROM_MEMORY) {
          const address = words[i + 1] ?? 0,
            size = words[i + 2] ?? 0,
            offset = address - record.model;
          if (offset < 0 || offset + size > data.length) throw Error("Invalid model mesh");
          this.#lists.set(address, data.subarray(offset, offset + size));
        }
        i += 1 + (command >>> 8);
      }
      out.set(words, to);
      to += words.length;
      at = from = at + 1 + (header >>> 8);
    }
    out.set(raw.subarray(from), to);
    const drawing = out.subarray(0, to + raw.length - from);
    if (scene.hero?.[1] === raw.length) end = drawing.length;
    return {
      drawing,
      lists: new Map(this.#lists),
      scene: scene.hero ? { ...scene, hero: [begin, end] as [number, number] } : scene,
    };
  }
}
