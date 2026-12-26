import type { ArtReader } from "../art.ts";
import { MODEL, type ModelRecord, type ModelResource, readModel } from "../model.ts";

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
