/**
 * Changes instructions of the linked program that mean something else on a DS.
 *
 * WebAssembly traps on a division by zero. The game's own division functions
 * gave an answer, and it counts on that, so every division whose divisor
 * isn't a plain number becomes a call to a function that answers the same
 * (host/float.cpp).
 *
 * The ports of the 3D chip aren't memory: each write is a command, so a store
 * to one becomes a call (host/geometry.cpp).
 *
 * Writes mark the pages of video memory touched since the last picture.
 * The checked build also stops at a load or store that isn't aligned as its
 * instruction says (host/checked.cpp). LLVM lowers the stated alignment where
 * the source copies bytes, so a pointer that is only cast or offset is fine.
 */
const SAFE = new Map([
  [0x6d, "SafeDivS"],
  [0x6e, "SafeDivU"],
  [0x6f, "SafeRemS"],
  [0x70, "SafeRemU"],
  [0x7f, "_ll_sdiv"],
  [0x80, "_ll_udiv"],
  [0x81, "_ll_mod"],
  [0x82, "_ull_mod"],
]);
const PORTS = { from: 0x04000400, to: 0x04000600, writer: "WriteGeometry" };
// These host functions only write their own matrices, Hero state and drawing buffer.
// Leave alignment checks in place in checked builds.
const PRIVATE_STORES = ["runMatrixCommand", "SubmitModelConfig"];
const CHECKED_LOAD = "CheckedLoad";
const STORES = new Map([
  [0x36, "Store32"],
  [0x37, "Store64"],
  [0x38, "StoreF32"],
  [0x39, "StoreF64"],
  [0x3a, "Store8"],
  [0x3b, "Store16"],
  [0x3c, "Store64Low8"],
  [0x3d, "Store64Low16"],
  [0x3e, "Store64Low32"],
]);
/** The functions the changed instructions call: the linker has to export them. */
export const rewriteTargets = (isChecked: boolean) => [
  ...SAFE.values(),
  PORTS.writer,
  ...STORES.values(),
  "MoveBytes",
  "FillBytes",
  ...(isChecked ? [CHECKED_LOAD] : PRIVATE_STORES),
];

class Reader {
  at: number;
  constructor(
    readonly b: Uint8Array,
    at = 0,
  ) {
    this.at = at;
  }
  u8() {
    return this.b[this.at++] ?? 0;
  }
  /** Steps over a number of either sign, which is all most operands need. */
  skip() {
    while (this.u8() & 0x80);
  }
  u() {
    let n = 0;
    for (let shift = 0; ; shift += 7) {
      const byte = this.u8();
      n += (byte & 0x7f) * 2 ** shift;
      if (!(byte & 0x80)) return n;
    }
  }
}

function leb(n: number): number[] {
  const out: number[] = [];
  do {
    const low = n % 128;
    n = Math.floor(n / 128);
    out.push(n ? low | 0x80 : low);
  } while (n);
  return out;
}

function signedLeb(n: number): number[] {
  const out = leb(n);
  if ((out.at(-1) ?? 0) & 0x40) out.push((out.pop() ?? 0) | 0x80, 0);
  return out;
}

/** Steps over one instruction's operands. Only what LLVM writes for this target. */
function skipOperands(r: Reader, op: number) {
  if (op === 0x02 || op === 0x03 || op === 0x04) r.skip();
  else if (op === 0x0c || op === 0x0d || op === 0x10 || (op >= 0x20 && op <= 0x26)) r.skip();
  else if (op === 0x0e) for (let n = r.u() + 1; n > 0; n--) r.skip();
  else if (op === 0x11) {
    r.skip();
    r.skip();
  } else if (op >= 0x28 && op <= 0x3e) {
    r.skip();
    r.skip();
  } else if (op === 0x3f || op === 0x40 || op === 0x41 || op === 0x42) r.skip();
  else if (op === 0x43) r.at += 4;
  else if (op === 0x44) r.at += 8;
  else if (op === 0xfc) {
    const kind = r.u();
    if (kind === 8 || kind === 10 || kind === 12 || kind === 14) {
      r.skip();
      r.skip();
    } else if (kind === 9 || kind === 11 || kind === 13 || kind >= 15) r.skip();
  } else if (op > 0xc4 || (op > 0x11 && op < 0x1a) || op === 0x1c)
    throw new Error(`unknown opcode ${op.toString(16)}`);
}

export function rewrite(wasm: Uint8Array, isChecked = false): Uint8Array {
  const r = new Reader(wasm, 8);
  const functions = new Map<string, number>();
  let imported = 0;
  let code: { start: number; end: number; body: number } | undefined;
  const text = () => {
    const n = r.u();
    r.at += n;
    return new TextDecoder().decode(wasm.subarray(r.at - n, r.at));
  };
  while (r.at < wasm.length) {
    const start = r.at;
    const id = r.u8();
    const size = r.u();
    const body = r.at;
    if (id === 2)
      for (let n = r.u(); n > 0; n--) {
        text();
        text();
        const kind = r.u8();
        if (kind === 0) {
          imported++;
          r.skip();
        } else if (kind === 1 || kind === 2) {
          if (kind === 1) r.skip();
          const limits = r.u8();
          r.skip();
          if (limits & 1) r.skip();
        } else r.at += 2;
      }
    if (id === 7)
      for (let n = r.u(); n > 0; n--) {
        const name = text();
        const kind = r.u8();
        const index = r.u();
        if (kind === 0) functions.set(name, index);
      }
    if (id === 10) code = { start, end: body + size, body };
    r.at = body + size;
  }
  if (!code) throw new Error("no code");
  const target = new Map([...SAFE].map(([op, name]) => [op, functions.get(name)]));
  const own = new Set(target.values());
  const portWriter = functions.get(PORTS.writer) ?? 0;
  own.add(portWriter);
  const checkedLoad = functions.get(CHECKED_LOAD) ?? 0;
  function required(name: string) {
    const index = functions.get(name);
    if (index === undefined) throw new Error(`Missing memory helper ${name}`);
    own.add(index);
    return index;
  }
  const stores = new Map([...STORES].map(([op, name]) => [op, required(name)]));
  const move = required("MoveBytes");
  const fill = required("FillBytes");
  if (isChecked) own.add(checkedLoad);
  const privateStores = new Set(isChecked ? [] : PRIVATE_STORES.map((name) => functions.get(name)));
  /** Pushes an access's offset and the address bits that have to be 0, for the function that checks it. */
  const checks = (align: number, offset: number, check: number) =>
    Uint8Array.from([0x41, ...signedLeb(offset), 0x41, align > 1 ? 3 : align ? 1 : 0, 0x10, ...leb(check)]);

  r.at = code.body;
  const count = r.u();
  const chunks: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const size = r.u();
    const start = r.at;
    const end = start + size;
    const pieces: Uint8Array[] = [];
    let from = start;
    if (!own.has(imported + i)) {
      for (let n = r.u(); n > 0; n--) {
        r.skip();
        r.u8();
      }
      let divisorIsKnown = false;
      while (r.at < end) {
        const at = r.at;
        const op = r.u8();
        const to = target.get(op);
        if (to !== undefined && !divisorIsKnown) {
          pieces.push(wasm.subarray(from, at), Uint8Array.from([0x10, ...leb(to)]));
          from = r.at;
        }
        if (op >= 0x36 && op <= 0x3e) {
          const align = r.u();
          const offset = r.u();
          const check = stores.get(op);
          if (offset >= PORTS.from && offset < PORTS.to) {
            if (op !== 0x36)
              throw new Error(`a port of the 3D chip written with instruction ${op.toString(16)}`);
            // the address and the value are on the stack
            pieces.push(
              wasm.subarray(from, at),
              Uint8Array.from([0x41, ...signedLeb(offset), 0x10, ...leb(portWriter)]),
            );
            from = r.at;
          } else if (!privateStores.has(imported + i)) {
            if (check === undefined) throw Error("Untracked store");
            pieces.push(wasm.subarray(from, at), checks(align, offset, check));
            from = r.at;
          }
          divisorIsKnown = false;
          continue;
        }
        if (isChecked && op >= 0x28 && op <= 0x35) {
          const align = r.u();
          const offset = r.u();
          if (align) {
            // The check hands the address on to the load itself.
            pieces.push(wasm.subarray(from, at), checks(align, offset, checkedLoad));
            from = at;
          }
          divisorIsKnown = false;
          continue;
        }
        if (op === 0xfc) {
          const kind = r.u();
          r.at = at + 1;
          if (kind === 8) throw Error("Unsupported memory.init");
          if (kind === 10 || kind === 11) {
            skipOperands(r, op);
            const f = kind === 10 ? move : fill;
            pieces.push(wasm.subarray(from, at), Uint8Array.from([0x10, ...leb(f)]));
            from = r.at;
            divisorIsKnown = false;
            continue;
          }
        }
        skipOperands(r, op);
        // 0 is one byte 0x00, and -1 one byte 0x7f
        divisorIsKnown = (op === 0x41 || op === 0x42) && wasm[at + 1] !== 0 && wasm[at + 1] !== 0x7f;
      }
    }
    pieces.push(wasm.subarray(from, end));
    r.at = end;
    chunks.push(Uint8Array.from(leb(pieces.reduce((n, p) => n + p.length, 0))), ...pieces);
  }
  const head = Uint8Array.from(leb(count));
  const size = chunks.reduce((n, c) => n + c.length, head.length);
  return Buffer.concat([
    wasm.subarray(0, code.start),
    Uint8Array.from([10, ...leb(size)]),
    head,
    ...chunks,
    wasm.subarray(code.end),
  ]);
}
