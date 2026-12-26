import { firstEndingAfter } from "@dqix/wire/art";
import { MODEL, type ModelResource, readModel } from "@dqix/wire/model";
import type { Console, Program } from "./console.ts";

export class Models {
  sources = new Map<number, { context: number; field: number; words: number[] }>();
  // Models and clips stay in place for many ticks. While the source and the
  // bytes are the same, one native comparison replaces the word by word patch.
  readonly #named = new Map<
    number,
    { archive: number; offset: number; length: number | undefined; bytes: Uint8Array; ref: ModelResource }
  >();
  constructor(
    readonly c: Console,
    readonly program: Program,
  ) {}

  // A pose may survive culling or be shared with clothing. Keep it only
  // while the originating Model3D still owns the same render array.
  prune() {
    const { view } = this.c;
    for (const [key, { context, field, words }] of this.sources) {
      if (
        !(view.getUint8(context + 0xa8) & 1) ||
        view.getUint32(context + 4, true) !== words[0] ||
        view.getUint32(context + 0x54, true) !== words[0] ||
        view.getUint32(context + field, true) !== key
      )
        this.sources.delete(key);
    }
  }

  begin(...args: Parameters<Models["write"]>) {
    try {
      return this.write(...args);
    } catch (error) {
      // Only a successful return advances the drawing cursor. A missing
      // source cannot unwind the game or prevent the next bone read.
      const model = args[0];
      this.program.missingArt++;
      if (!this.program.missingModels.has(model)) {
        this.program.missingModels.add(model);
        const map = this.c.view.getUint16(0x020fb3f0, true);
        console.warn(`Missing model 0x${model.toString(16)} on map ${map}: ${error}`);
      }
      return 0;
    }
  }

  private write(
    model: number,
    context: number,
    material: number,
    mesh: number,
    bind: number,
    config: number,
    axis: number,
    refresh: number,
    dma: number,
    at: number,
    left: number,
  ) {
    const { view } = this.c;
    const word = (p: number) => view.getUint32(p, true);
    const field = (off: number) => (context ? word(context + off) : 0);
    if (field(0x28) || field(0x30)) throw Error("Custom model program");
    if (field(24)) throw Error("Unsupported visibility animation");
    const flags = field(0);
    const defaults = [word(config + 0x94), word(config + 0x98), word(config + 0x9c)];
    const joints = field(0x34),
      materials = field(0x38);
    const part = context ? -1 : material | (mesh << 8) | (bind << 16);
    const record = [
      0,
      model,
      flags,
      +(dma === -1),
      ...defaults,
      part,
      field(0x20) ? view.getUint8(context + 0x24) : 0,
      refresh,
      word(axis),
      word(axis + 4),
      word(axis + 8),
      joints,
      materials,
    ];
    function clips(p: number) {
      const out = [0];
      let n = 0;
      for (; p; p = word(p + 16)) {
        const handle = word(p + 8);
        const texture = word(handle) === 0x5450004d ? word(p + 20) : 0;
        const count = view.getUint8(p + 25);
        out.push(handle, word(p), word(p + 4), texture, count);
        for (let j = 0; j < count; j += 2) {
          const start = p + 26 + j * 2;
          out.push(view.getUint16(start, true) | (j + 1 < count ? view.getUint16(start + 2, true) << 16 : 0));
        }
        n++;
      }
      out[0] = n;
      return out;
    }
    const source = (offset: number, list: number, globals: number[]) => {
      const key = field(offset);
      if (key && !(flags & 1)) {
        const cached = this.sources.get(key);
        if (!cached) throw Error(`Missing model cache ${key.toString(16)} flags ${flags}`);
        return cached.words;
      }
      const result = [model, ...globals, ...clips(list)];
      if (key) this.sources.set(key, { context, field: offset, words: result });
      return result;
    };
    record.push(...source(0x34, field(16), []), ...source(0x38, field(8), defaults));
    record[0] = MODEL | ((record.length - 1) << 8);
    if (record.length > left) throw Error("Full drawing");
    const out = new Uint32Array(this.c.memory.buffer, at, left);
    out.set(record);
    let i = record.length;
    for (const [handle, ref] of this.resources(out.subarray(0, i))) {
      out.set([handle, ref.file, ref.member, ref.part, ref.offset, ref.length, ref.changes.length], i);
      i += 7;
      out.set(ref.changes, i);
      i += ref.changes.length;
    }
    out[0] = MODEL | ((i - 1) << 8);
    return i;
  }

  resources(raw: Uint32Array) {
    const { view, memory } = this.c;
    const r = readModel(raw);
    const resources = new Map<number, ModelResource>();
    const add = (handle: number, length?: number) => {
      if (!handle || resources.has(handle)) return;
      const ranges = this.c.origins.ranges;
      const o = ranges[firstEndingAfter(ranges, handle)];
      if (!o || o.start > handle) throw Error(`Missing origin ${handle.toString(16)}`);
      const { archive } = o;
      const offset = o.offset + handle - o.start;
      const named = this.#named.get(handle);
      if (
        named?.archive === archive &&
        named.offset === offset &&
        named.length === length &&
        !Buffer.compare(named.bytes, memory.subarray(handle, handle + named.bytes.length))
      ) {
        resources.set(handle, named.ref);
        return;
      }
      const src = this.program.art.models
        .get(archive)
        ?.find((s) => s.start <= offset && offset < s.start + s.data.length);
      if (!src) throw Error(`Missing source ${handle.toString(16)} ${archive}.${offset}`);
      const pos = offset - src.start;
      const size = length ?? src.data.length - pos;
      const changes: number[] = [];
      if (size + pos > src.data.length || size % 4)
        throw Error(`Invalid resource length ${handle.toString(16)} ${size} ${src.data.length - pos}`);
      const rom = new DataView(src.data.buffer, src.data.byteOffset + pos, size);
      for (let j = 0; j < size; j += 4) {
        const value = view.getUint32(handle + j, true);
        if (rom.getUint32(j, true) !== value) changes.push(j / 4, value);
      }
      const ref = { file: src.file, member: src.member, part: src.part, offset: pos, length: size, changes };
      resources.set(handle, ref);
      if (this.#named.size >= 256) this.#named.clear();
      this.#named.set(handle, {
        archive,
        offset,
        length,
        // Unchanged resources share the program's copy of the ROM.
        bytes: changes.length ? memory.slice(handle, handle + size) : src.data.subarray(pos, pos + size),
        ref,
      });
    };
    for (const handle of [r.model, r.joints.model, r.materials.model])
      add(handle, view.getUint32(handle, true));
    for (const clip of [...r.joints.clips, ...r.materials.clips]) {
      add(clip.handle);
      if (clip.texture) add(clip.texture, view.getUint32(clip.texture + 20, true));
    }
    return resources;
  }
}
