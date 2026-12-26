import { view } from "@dqix/rom/rom";

/** Parts of a BMD0 model that are packed geometry lists. Both dictionaries
 * contain 32-bit offsets. Models are relative to MDL0 and shapes to their dictionary. */
export function* meshes(data: Uint8Array) {
  const v = view(data);
  if (data.length < 20 || v.getUint32(0, true) !== 0x30444d42) return;
  const set = v.getUint32(16, true);
  if (v.getUint32(set, true) !== 0x304c444d) return;
  function* offsets(at: number) {
    const table = at + v.getUint16(at + 6, true);
    if (v.getUint16(table, true) !== 4) throw new Error("Invalid model dictionary");
    for (let i = 0; i < v.getUint8(at + 1); i++) yield v.getUint32(table + 4 + i * 4, true);
  }
  for (const model of offsets(set + 8)) {
    const shapes = set + model + v.getUint32(set + model + 12, true);
    for (const shape of offsets(shapes)) {
      const header = shapes + shape;
      const start = header + v.getUint32(header + 8, true);
      const size = v.getUint32(header + 12, true);
      if (start + size > data.length || start % 4 || size % 4) throw new Error("Invalid model bounds");
      if (size) yield { start, size, flags: v.getUint32(header + 4, true) };
    }
  }
}
