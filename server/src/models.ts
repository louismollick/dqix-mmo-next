import { firstEndingAfter } from "@dqix/wire/art";
import { MODEL, type ModelResource, readModel } from "@dqix/wire/model";
import type { Console, Program } from "./console.ts";

export type Capture = (
  record: Uint32Array,
  state: Int32Array,
  words: Uint32Array,
  resources: Map<number, ModelResource>,
) => void;

export class Models {
  capture?: Capture;
  sources = new Map<number, number[]>();
  #at = 0;
  #state = new Int32Array(1093);
  #reads: number[] = [];

  constructor(
    readonly c: Console,
    readonly program: Program,
  ) {}

  begin(
    model: number,
    context: number,
    material: number,
    mesh: number,
    bind: number,
    config: number,
    state: number,
    axis: number,
    refresh: number,
    dma: number,
    at: number,
    left: number,
    includeResources: number,
  ) {
    const { view } = this.c;
    const word = (p: number) => view.getUint32(p, true);
    const field = (off: number) => (context ? word(context + off) : 0);
    if (field(0x28) || field(0x30)) throw Error("Custom model program");
    const flags = field(0);
    const defaults = [word(config + 0x94), word(config + 0x98), word(config + 0x9c)];
    const joints = field(0x34),
      materials = field(0x38);
    const part = context ? -1 : material | (mesh << 8) | (bind << 16);
    const record = [
      0,
      model,
      flags,
      word(config + 0xfc),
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
    const source = (key: number, list: number, globals: number[]) => {
      if (key && !(flags & 1)) {
        const cached = this.sources.get(key);
        if (!cached) throw Error(`Missing model cache ${key.toString(16)} flags ${flags}`);
        return cached;
      }
      const result = [model, ...globals, ...clips(list)];
      if (key) this.sources.set(key, result);
      return result;
    };
    record.push(
      ...source(joints, field(16), []),
      ...source(materials, field(8), defaults),
      ...clips(field(24)),
    );
    record[0] = MODEL | ((record.length - 1) << 8);
    if (record.length > left) throw Error("Full drawing");
    const out = new Uint32Array(this.c.memory.buffer, at, left);
    out.set(record);
    if (includeResources) {
      let i = record.length;
      for (const [handle, ref] of this.resources(out.subarray(0, i))) {
        out.set([handle, ref.file, ref.member, ref.part, ref.offset, ref.length, ref.changes.length], i);
        i += 7;
        out.set(ref.changes, i);
        i += ref.changes.length;
      }
      out[0] = MODEL | ((i - 1) << 8);
    }
    this.#at = at;
    if (this.capture) this.#state.set(new Int32Array(this.c.memory.buffer, state, 1093));
  }

  resources(raw: Uint32Array) {
    const { view } = this.c;
    const r = readModel(raw);
    const resources = new Map<number, ModelResource>();
    const add = (handle: number, length?: number) => {
      if (!handle || resources.has(handle)) return;
      const ranges = this.c.origins.ranges;
      const o = ranges[firstEndingAfter(ranges, handle)];
      if (!o || o.start > handle) throw Error(`Missing origin ${handle.toString(16)}`);
      const offset = o.offset + handle - o.start;
      const src = this.program.art.models
        .get(o.archive)
        ?.find((s) => s.start <= offset && offset < s.start + s.data.length);
      if (!src) throw Error(`Missing source ${handle.toString(16)} ${o.archive}.${offset}`);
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
      resources.set(handle, {
        file: src.file,
        member: src.member,
        part: src.part,
        offset: pos,
        length: size,
        changes,
      });
    };
    for (const handle of [r.model, r.joints.model, r.materials.model])
      add(handle, view.getUint32(handle, true));
    for (const clip of [...r.joints.clips, ...r.materials.clips, ...r.visibility]) {
      add(clip.handle);
      if (clip.texture) add(clip.texture, view.getUint32(clip.texture + 20, true));
    }
    return resources;
  }

  track(end: number, count: number) {
    this.#reads.push(end - count * 32, end);
  }

  end(start: number, count: number) {
    const reads = this.#reads;
    this.#reads = [];
    if (!this.capture) return;
    const { memory } = this.c;
    const raw = new Uint32Array(memory.buffer, this.#at, (start - this.#at) / 4);
    const resources = this.resources(raw);
    const words = new Uint32Array(memory.buffer, start, count);
    // Each tracking-only read saves and immediately restores the projection.
    let normalized = words;
    if (reads.length) {
      normalized = words.slice();
      for (let j = reads.length - 2; j >= 0; j -= 2) {
        const a = ((reads[j] ?? 0) - start) / 4,
          b = ((reads[j + 1] ?? 0) - start) / 4;
        normalized.copyWithin(a, b);
        normalized = normalized.subarray(0, normalized.length - (b - a));
      }
    }
    this.capture(raw, this.#state, normalized, resources);
  }
}
