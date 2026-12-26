import type { ArtReader } from "../art.ts";
import { Kept } from "../kept.ts";
import { MODEL, type ModelRecord, readModel } from "../model.ts";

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

/** Parsed models and meshes are keyed by these immutable bytes. Handles can
 * change across pictures or differ between two Heroes wearing the same gear. */
export class ModelResources {
  readonly #bytes = new Kept<string, Uint8Array>(4 << 20, (data) => Math.max(1024, data.length));
  constructor(private readonly art: Pick<ArtReader, "model">) {}

  resolve(drawing: Uint32Array) {
    const models = new Map<number, ModelDraw>();
    for (let at = 0; at < drawing.length; ) {
      const header = drawing[at] ?? 0;
      if ((header & 255) === MODEL) {
        const resources = new Map<number, Uint8Array>();
        const record = readModel(drawing, at, (id, ref) => {
          const key = [ref.file, ref.member, ref.part, ref.offset, ref.length, ...ref.changes].join(",");
          resources.set(
            id,
            this.#bytes.get(key, () => this.art.model(ref)),
          );
        });
        models.set(at, { record, resources });
      }
      at += 1 + (header >>> 8);
    }
    return models;
  }
}
