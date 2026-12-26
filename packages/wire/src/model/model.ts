import { view } from "@dqix/rom/rom";
import { bindJoint } from "./joints.ts";
import { dictionary, material, name } from "./materials.ts";

type Term = { slot: number; weight: number; position: Int32Array; normal: Int32Array };

function commands(d: DataView, start: number, end: number, envelopes: number) {
  const result = [];
  let p = start;
  const byte = () => d.getUint8(p++);
  const matrix = (offset: number, n: number) =>
    Int32Array.from({ length: n }, (_, i) => d.getInt32(offset + 4 * i, true));
  while (p < end) {
    const op = byte(),
      kind = op & 31;
    if (kind === 1) return result;
    if (!kind) continue;
    if (kind === 11) {
      result.push({ kind, scale: d.getInt32(op & 32 ? 32 : 28, true) } as const);
      continue;
    }
    const index = byte();
    switch (kind) {
      case 2:
        result.push({ kind, visible: !!byte() } as const);
        break;
      case 3:
      case 4:
      case 5:
        result.push({ kind, index } as const);
        break;
      case 6:
      case 7:
      case 8: {
        const parent = kind === 6 ? byte() : 0,
          flags = kind === 6 ? byte() : 0;
        const store = op & 32 ? byte() : -1,
          restore = op & 64 ? byte() : -1;
        result.push({ kind, index, parent, flags, store, restore } as const);
        break;
      }
      case 9: {
        const count = byte(),
          terms: Term[] = [];
        for (let i = 0; i < count; i++) {
          const slot = byte(),
            at = envelopes + byte() * 84,
            weight = byte();
          terms.push({ slot, weight, position: matrix(at, 12), normal: matrix(at + 48, 9) });
        }
        result.push({ kind, index, terms } as const);
        break;
      }
      default:
        throw Error("Invalid model command");
    }
  }
  throw Error("Unterminated model commands");
}

/** Offsets within one MDL0 entry. The scene commands already specify evaluation
 * order, including when a bone slot can be reused for a different matrix. */
export function model(data: Uint8Array) {
  const d = view(data),
    w = (p: number) => d.getUint32(p, true);
  const materials = w(8),
    shapes = w(12),
    rule = d.getUint8(21);
  if (rule !== 0 && rule !== 2) throw Error("Invalid scaling rule");
  if (d.getUint8(22) !== 3) throw Error("Invalid texture transform");
  const joints = dictionary(d, 64, (p) => bindJoint(d, 64 + w(p)));
  const table = 64 + d.getUint16(70, true);
  const names = table + d.getUint16(table + 2, true);
  // A named offset joint moves free billboards along the perspective ray.
  const offset = joints.find((_, i) => name(d, names + 16 * i).replace(/\0+$/, "") === "zure");
  return {
    billboardOffset: offset?.values[11] ?? 0,
    scale: d.getInt32(28, true),
    inverse: d.getInt32(32, true),
    rule,
    joints,
    materials: dictionary(d, materials + 4, (p) => material(d, materials + w(p))),
    meshes: dictionary(d, shapes, (p) => {
      const at = shapes + w(p),
        offset = at + w(at + 8),
        size = w(at + 12);
      if (offset + size > data.length || size % 4) throw Error("Invalid model mesh");
      return { offset, size, flags: w(at + 4), data: data.subarray(offset, offset + size) };
    }),
    commands: commands(d, w(4), materials, w(16)),
  };
}
