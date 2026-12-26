/** Only the story and model tests compare against a command stream. */
import { MODEL, type ModelRecord } from "../model.ts";
import { COMMAND_WORDS, DRAW_FROM_MEMORY, MAX_DRAWING, type Scene } from "../picture.ts";
import type { Drawing, ModelDraw } from "./drawing.ts";
import { get } from "./joints.ts";
import { ModelPlayer } from "./player.ts";

class Words {
  readonly data = new Uint32Array(MAX_DRAWING);
  at = 0;

  emit(...args: number[]) {
    this.data.set(args, this.at);
    this.at += args.length;
  }

  matrix(header: number, m: Int32Array | Uint32Array, offset = 0) {
    this.data[this.at++] = header;
    for (let i = 0; i < header >>> 8; i++) this.data[this.at++] = get(m, i + offset);
  }
}

export class ReferencePlayer extends ModelPlayer {
  readonly #buffer = new Words();
  /** Reference output for story comparisons. Returned words live until the next call. */
  words(record: ModelRecord) {
    const out = this.#buffer;
    out.at = 0;
    this.trace = out;
    try {
      this.draw(
        record,
        (mesh) => {
          if (!(mesh.flags & 8) || (!record.inline && mesh.size >= 256)) {
            out.emit(0x200 | DRAW_FROM_MEMORY, record.model + mesh.offset, mesh.size);
            return;
          }
          // Short matrix-bearing meshes used packed FIFO commands. The mesh
          // consumer handles these directly. Only the word stream unpacks them.
          const words = new Uint32Array(mesh.data.buffer, mesh.data.byteOffset, mesh.size / 4);
          for (let i = 0; i < words.length; ) {
            for (let packed = get(words, i++); packed; packed >>>= 8) {
              const op = packed & 255;
              if (!op) continue;
              const n = COMMAND_WORDS[op];
              if (n === undefined || i + n > words.length) throw Error("Invalid inline mesh");
              const at = out.at;
              out.emit(op | (n << 8), ...words.subarray(i, i + n));
              this.command(out.data, at);
              i += n;
            }
          }
        },
        (m) => {
          out.emit(0x130, m.diffuse, 0x131, m.specular, 0x129, m.polygon, 0x12a, m.texture, 0x12b, m.palette);
          const matrix = m.textureMatrix;
          if (matrix) {
            out.emit(0x110, 3);
            out.matrix(get(m.uv, 0) & 8 ? 0x1016 : 0x1018, matrix);
            out.emit(0x110, 2);
          }
        },
      );
      if (out.at > MAX_DRAWING) throw Error("Oversized model");
      return out.data.subarray(0, out.at);
    } finally {
      this.trace = undefined;
    }
  }
}

/** The story oracle hashes the historical word stream, including cached mesh addresses. */
export class ModelDrawing {
  #resources: ModelDraw["resources"] | undefined;
  readonly #player = new ReferencePlayer((id) => this.#resources?.get(id));
  readonly #out = new Uint32Array(MAX_DRAWING);
  readonly #lists = new Map<number, Uint8Array>();

  expand({ drawing: raw, models, scene, lists }: Drawing & { scene: Scene }) {
    const out = this.#out;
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
    const drawing = out.slice(0, to + raw.length - from);
    if (scene.hero?.[1] === raw.length) end = drawing.length;
    const adjusted: Scene = scene.hero ? { ...scene, hero: [begin, end] } : scene;
    return { drawing, lists: new Map(this.#lists), scene: adjusted };
  }
}
