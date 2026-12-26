import type { Pointer } from "./config.ts";
import type { ObjectSymbols } from "./wasmobj.ts";

// These tables are private to their source file. Only the original copies go
// unused. Require both the table and an address-taken local callback in Clang's
// object. A local function alone isn't enough (e.g. the shared VRAM defaults).
const localTables: [string, string, number, number, number][] = [
  // Source, original table, callback count, byte offset and stride.
  ["Graphics/BGLayer", "setOffsetLookup$838", 8, 0, 4],
  ["Graphics/BGLayer", "setPriorityLookup$832", 8, 0, 4],
  ["Graphics/AtmosphericEffect", "effectScriptOpcodes", 10, 4, 8],
  ["Graphics/LightingInfo", "s_lightingOpcodes", 7, 4, 8],
];

const direct: [string, number, number[]][] = [
  ["g_nitro3DLoadMaterialTextureMatrixProcs", 0x020f1cf8, [0x020ba11c, 0x020ba5ac, 0x020bac74, 0x020bb29c]],
  ["s_materialBindProcs", 0x020f1d18, [0x020b45e0]],
  ["s_meshDrawProcs", 0x020f1d28, [0x020b4b18]],
  ["g_nitro3DSubmitBoneMatrixProcs", 0x020f1ce0, [0x020b99b0, 0x020b9a6c, 0x020ba264]],
  [
    "matrixCompositionProcs$756",
    0x020f1e88,
    [0x020b9c80, 0x020b9d88, 0x020b9e58, 0x020b9ed4, 0x020b9f1c, 0x020b9ffc, 0x020ba0b4, 0x020ba0f8],
  ],
  [
    "matrixCompositionProcs$1072",
    0x020f1ea8,
    [0x020ba778, 0x020ba880, 0x020ba968, 0x020ba9e8, 0x020baa30, 0x020bab28, 0x020bac00, 0x020bac50],
  ],
  [
    "matrixCompositionProcs$1261",
    0x020f1ec8,
    [0x020badbc, 0x020baf10, 0x020baff0, 0x020bb074, 0x020bb0c8, 0x020bb194, 0x020bb238, 0x020bb278],
  ],
];

/** Why a particular original slot may be cleared. An unrecognized slot or target is a build error. */
export function clearedPointer(
  module: string,
  p: Pointer,
  name: string,
  {
    compiled,
    symbols,
    usedData,
  }: { compiled: Map<string, ObjectSymbols>; symbols: Map<string, number>; usedData: Set<string> },
): string | undefined {
  if (module !== p.module) return;
  if (module === "main") {
    const commands = symbols.get("s_renderCommands");
    if (commands !== undefined) {
      const index = (p.from - commands) / 4;
      const fn = `RenderCommand_${index}`;
      if (
        Number.isInteger(index) &&
        index >= 0 &&
        index < 14 &&
        name === `_Z${fn.length}${fn}P27Nitro3DRenderCommandHandleri` &&
        !usedData.has("s_renderCommands") &&
        !usedData.has(`data_${p.from.toString(16).padStart(8, "0")}`)
      )
        return "browser model commands";
    }
    // Retired dispatch tables. An alias for any original slot keeps the entire table live.
    for (const [table, start, targets] of direct) {
      const index = (p.from - start) / 4;
      if (targets[index] !== p.to) continue;
      if (
        usedData.has(table) ||
        targets.some((_, i) => usedData.has(`data_${(start + i * 4).toString(16).padStart(8, "0")}`))
      )
        return;
      return `direct submission: ${table}`;
    }
    for (const [file, table, count, offset, stride] of localTables) {
      const start = symbols.get(table);
      if (start === undefined) continue;
      const index = (p.from - start - offset) / stride;
      if (!Number.isInteger(index) || index < 0 || index >= count) continue;
      if (usedData.has(table) || usedData.has(`data_${start.toString(16).padStart(8, "0")}`)) return;
      const localTable = table.replace(/\$\d+$/, "");
      const obj = compiled.get(`src/${file}.cpp`);
      if (!obj?.data.some((s) => s.local && s.defined && s.name.endsWith(localTable))) return;
      const local = name.replace(/^_Z/, "_ZL");
      if (obj.funcs.some((f) => f.local && f.defined && f.isPointedAt && f.name === local))
        return `Clang: ${file}::${table}`;
    }
  }

  // StartGame runs these through __wasm_call_ctors before walking the original list.
  const source = constructors.get(`${module}:${p.from.toString(16)}`);
  if (source) {
    const file = source.split("/").at(-1);
    if (name === `__sinit_${file}` && compiled.get(source)?.ctors.includes(`_GLOBAL__sub_I_${file}`))
      return `Clang constructor: ${source}`;
  }
  return omitted.get(`${module}:${p.from}:${p.to}`);
}

const constructors = new Map([
  ["main:20eeb38", "src/Combat/Main/func_0203e8f8.cpp"],
  ["main:20eeb44", "src/Combat/Main/func_020466d0.cpp"],
  ["main:20eeb48", "src/Graphics/LightingManager.cpp"],
  ["main:20eebb0", "src/Filesystem/GPC.cpp"],
  ["main:20eebbc", "src/Combat/Main/data_020e68f4.cpp"],
  ["ov033:22a29e4", "src/Filesystem/Overlay_33/Ov33BackgroundLoader.cpp"],
]);

// Pin omissions to both ends of each relocation. Another table using the
// same target, even within a retired overlay, still needs review.
const omitted = new Map<string, string>();
function slots(module: string, reason: string, first: number, stride: number, targets: number[]) {
  for (const [i, to] of targets.entries()) omitted.set(`${module}:${first + i * stride}:${to}`, reason);
}

// AtmosphericEffect and LightingInfo initialize only unused file-static time sums.
slots("main", "unused time sums", 0x020eeb74, 4, [0x020e6124, 0x020e61ac]);
slots("main", "exceptions disabled", 0x020ef070, 4, [0x0200efa0, 0x0200efac]);
// The release linker drops the digest callers (Download Play) and the three
// alternative loader entry points. Neither path is implemented for debug calls.
slots("main", "unsupported Download Play digest", 0x020f2154, 4, [0x020c0e9c]);
slots("ov034", "unsupported alternate loader", 0x022a2a30, 4, [0x022a2a04]);
slots("ov034", "unsupported alternate loader", 0x022a2a48, 4, [0x022a21a8]);
slots("ov016", "replaced movie reader", 0x0219d07c, 4, [0x0218e78c, 0x0218e790]);
slots(
  "ov016",
  "replaced movie reader",
  0x0219d0a0,
  4,
  [0x0218f6b4, 0x0218e62c, 0x0218f540, 0x0218f58c, 0x0218f5fc, 0x0218f678, 0x0218f6a0],
);
slots(
  "ov029",
  "absent cartridge routines",
  0x021da8b4,
  4,
  [0x021d90ec, 0x021d9788, 0x021d9a24, 0x021da374, 0x021da844],
);

const wifi = "removed Wi-Fi setup";
slots("ov031", wifi, 0x02248ec4, 4, [0x02235cac, 0x02235cdc]);
slots("ov031", wifi, 0x02248ef8, 4, [0x02235f30, 0x02235f70, 0x02235fb0, 0x02235ff4, 0x02236038]);
slots("ov031", wifi, 0x02248f0c, 4, [0x02235e74, 0x02235e90, 0x02235eac, 0x02235ecc, 0x02235eec]);
slots("ov031", wifi, 0x022491d8, 4, [0x02233e28, 0x02233e3c]);
slots("ov031", wifi, 0x02249664, 4, [0x02249650]);
slots("ov031", wifi, 0x0224b07c, 4, [0x0221e459, 0x0221e471]);
slots("ov031", wifi, 0x0224b12c, 4, [0x0221f9a1, 0x0221f9d1]);
slots("ov031", wifi, 0x0224c8a8, 4, [0x022436c0, 0x022436e0, 0x02243708, 0x02243714]);
slots("ov031", wifi, 0x0224c8c0, 8, [0x02243008, 0x02243010, 0x02243348]);
slots("ov031", wifi, 0x0224c8e0, 8, [0x02243008, 0x02243010, 0x02243144, 0x02243018, 0x02243300]);
