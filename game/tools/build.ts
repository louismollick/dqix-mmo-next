/**
 * Compiles the game to WebAssembly: `bun game/tools/build.ts` writes
 * game/build/game.wasm and game/build/game.json (the pointers to fix up in
 * the original data).
 *
 * The C++ keeps the original's memory: every named piece of data sits at its
 * original address (ds.o, wasmobj.ts), so the tables the server reads from
 * its operator's ROM fit as they are, and the memory can be compared with the
 * original game's byte for byte. Only code pointers differ: they are table
 * indexes here.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { join, relative } from "node:path";
import { adapter, adapterName, lost } from "./adapters.ts";
import { type ModuleConfig, readConfig } from "./config.ts";

import { overlayCalls } from "./overlays.ts";
import { clearedPointer } from "./pointers.ts";
import { rewrite, rewriteTargets } from "./rewrite.ts";
import { armShifts } from "./shifts.ts";
import { changeImports, type FuncSym, readObject, type Sig, writeDsObject } from "./wasmobj.ts";

const GAME = join(import.meta.dir, "..");
/** clang, wasm-ld and wasm-opt. */
const LLVM = process.env.LLVM_BIN ?? "";
if (!existsSync(join(LLVM, "wasm-ld")))
  throw new Error("LLVM_BIN: the folder with clang, wasm-ld and wasm-opt");
/**
 * Checked: traps on misaligned loads and stores, which the DS and WebAssembly do differently. Test it with
 * DQIX_BUILD=game/build/checked.
 */
const CHECKED = process.argv.includes("--checked");
/** Compare MODEL against original words, or test game state without drawing. */
const MODEL_FLAGS = process.argv.includes("--dual")
  ? ["-DDUAL"]
  : process.argv.includes("--models")
    ? ["-DMODEL_ONLY"]
    : [];
/** Debug: readable stacks, and every function exported. */
const DEBUG = process.argv.includes("--debug");
const OUT = join(GAME, CHECKED ? "build/checked" : "build");
const OBJ = join(OUT, "obj");

/** Where the original program lives in memory: from the instruction memory to the end of the shared area. */
export const DS_BASE = 0x01000000;
const DS_SIZE = 0x01800000;

const FLAGS = [
  "--target=wasm32",
  CHECKED ? "-O1" : "-O2",
  "-c",
  // A result nobody returns or a variable nobody sets is whatever the original had in that register: say what it is.
  "-Werror=return-type",
  "-Wno-return-type-c-linkage",
  "-Werror=uninitialized",
  "-ffreestanding",
  "-fno-exceptions",
  "-fno-rtti",
  "-fno-threadsafe-statics",
  // The code was written to match one old compiler: keep what that one allowed.
  "-fno-strict-aliasing",
  "-fwrapv",
  "-fno-strict-return",
  "-fno-delete-null-pointer-checks",
  "-fno-strict-enums",
  "-fsigned-char",
  "-ffp-contract=off",
  "-ftrivial-auto-var-init=zero",
  "-mbulk-memory",
  "-msign-ext",
  "-mnontrapping-fptoint",
  "-ferror-limit=3",
  "-fpack-struct=4", // its 64-bit members need only 4-byte alignment
  "-Wno-address-of-temporary",
  "-Wno-c++11-narrowing",
  "-Dusa",
  "-DDQIX_IDE=1",
  `-I${GAME}/include`,
  `-I${GAME}/include/NitroSDK`,
  `-I${GAME}/host`,
  "-include",
  `${GAME}/host/compat.h`,
  ...(CHECKED ? ["-DCHECKED"] : []),
];

/** For the second half of the compiler, after armShifts. */
const IR_FLAGS = [
  ...FLAGS.filter((f) => /^(--target|-O|-c$|-m|-f(no-|wrapv|freestanding))/.test(f)),
  "-x",
  "ir",
];

function filesUnder(dir: string, ends: RegExp): string[] {
  return readdirSync(join(GAME, dir), { recursive: true })
    .map((f) => join(dir, String(f)))
    .filter((f) => ends.test(f))
    .sort();
}

const hash = (...parts: (string | Uint8Array)[]) => {
  const h = createHash("sha1");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("hex");
};

function run(cmd: string, args: string[], input = ""): Promise<{ ok: boolean; out: string; err: string }> {
  return new Promise((done) => {
    const p = spawn(cmd, args, { stdio: "pipe" });
    let out = "";
    let err = "";
    p.stdout.setEncoding("utf8").on("data", (d) => {
      out += d;
    });
    p.stderr.on("data", (d) => {
      err += d;
    });
    p.stdin.on("error", () => {}); // it stopped reading: its exit code says why
    p.stdin.end(input);
    p.on("close", (code) => done({ ok: code === 0, out, err }));
  });
}

/** Compiles every source whose text, flags or headers changed; returns the objects by source. */
async function compile(): Promise<Map<string, string>> {
  mkdirSync(OBJ, { recursive: true });
  const text = (f: string) => readFileSync(join(GAME, f), "utf8");
  const common = hash(
    LLVM,
    FLAGS.join(" "),
    ...MODEL_FLAGS,
    text("tools/shifts.ts"),
    text("host/compat.h"),
    ...filesUnder("include", /\.h$/).map(text),
  );
  const sources = filesUnder("src", /\.(cpp|c)$/).concat(filesUnder("host", /\.(cpp|c)$/));
  const objects = new Map<string, string>();
  const todo: [string, string][] = [];
  for (const s of sources) {
    const code = text(s);
    const o = join(OBJ, `${hash(common, s, code, code.includes('"host.h"') ? text("host/host.h") : "")}.o`);
    objects.set(s, o);
    if (!existsSync(o)) todo.push([s, o]);
  }
  if (todo.length) console.log(`compiling ${todo.length} of ${sources.length} files`);
  const failed: string[] = [];
  const worker = async () => {
    for (let job = todo.pop(); job; job = todo.pop()) {
      const [s, o] = job;
      const std = s.endsWith(".c") ? "-std=gnu99" : "-std=gnu++11";
      const clang = join(LLVM, "clang");
      const unoptimized = ["-Xclang", "-disable-llvm-passes", "-emit-llvm", "-S", "-o", "-"];
      let r = await run(clang, [...FLAGS, ...MODEL_FLAGS, std, join(GAME, s), ...unoptimized]);
      if (r.ok) r = await run(clang, [...IR_FLAGS, "-", "-o", `${o}.tmp`], armShifts(r.out));
      if (r.ok) renameSync(`${o}.tmp`, o);
      else {
        objects.delete(s);
        failed.push(
          `${s}\n${r.err
            .split("\n")
            .filter((l) => / (fatal )?error: /.test(l))
            .slice(0, 3)
            .join("\n")}`,
        );
      }
    }
  };
  await Promise.all(Array.from({ length: cpus().length }, worker));
  if (failed.length) {
    writeFileSync(join(OUT, "failed.txt"), failed.sort().join("\n\n"));
    console.log(`${failed.length} files don't compile: ${relative(process.cwd(), join(OUT, "failed.txt"))}`);
    if (!process.argv.includes("--keep-going")) process.exit(1);
  }
  return objects;
}

type Defined = { sig: Sig; source: string };

/** Everything the objects define and use, and where their declarations disagree. */
function link(objects: Map<string, string>, config: ModuleConfig[]) {
  const funcs = new Map<string, Defined>();
  const dataDefs = new Set<string>();
  const used = new Map<string, { sig: Sig; source: string; isCalled: boolean; isPointedAt: boolean }[]>();
  const usedData = new Set<string>();
  const symbolsOf = new Map<string, FuncSym[]>();
  const weak = new Set<string>();
  const twice: string[] = [];
  const compiled = new Map<string, ReturnType<typeof readObject>>();
  const inits = new Map<string, string[]>();
  for (const [source, o] of objects) {
    const symbols = readObject(readFileSync(o));
    compiled.set(source, symbols);
    if (symbols.ctors.length) inits.set(source, symbols.ctors);
    symbolsOf.set(source, symbols.funcs);
    for (const f of symbols.funcs) {
      if (f.local) continue;
      if (!f.defined) {
        const list = used.get(f.name) ?? [];
        list.push({ ...f, source });
        used.set(f.name, list);
      } else {
        const other = funcs.get(f.name);
        if (other && !f.weak && !weak.has(f.name)) twice.push(`${f.name}\t${other.source}\t${source}`);
        if (!other || (!f.weak && weak.has(f.name))) {
          funcs.set(f.name, { sig: f.sig, source });
          if (f.weak) weak.add(f.name);
          else weak.delete(f.name);
        }
      }
    }
    for (const d of symbols.data) if (!d.local) (d.defined ? dataDefs : usedData).add(d.name);
  }

  if (twice.length) console.log(`defined twice:\n${twice.join("\n")}`);
  const missing: string[] = [];
  // Calls through another declaration go through an adapter. A call that needs
  // a value no declaration gives is for a person to fix in the source.
  const wrong: string[] = [];
  const adapters = new Map<string, string>();
  for (const [name, uses] of used) {
    const sig = uses[0]?.sig;
    if (!sig || funcs.has(name) || name.startsWith("host_") || name === "__wasm_call_ctors") continue;
    missing.push(`${name}\t${sig}\t${uses.length}\t${uses[0]?.source}`);
  }
  const doubtful = overlayCalls(symbolsOf, config);
  const renames = new Map<string, Map<string, string>>();
  const retypes = new Map<string, Map<string, Sig>>();
  for (const [name, uses] of used) {
    const def = funcs.get(name);
    if (!def) continue;
    for (const u of uses) {
      const overlay = doubtful.get(`${u.source}:${name}`);
      if (u.isPointedAt && u.sig !== def.sig) {
        // A pointer is to the function itself, so that calls through it lose nothing.
        if (u.isCalled) throw new Error(`${u.source}: calls and points at ${name}: declare it as ${def.sig}`);
        const list = retypes.get(u.source) ?? new Map<string, Sig>();
        retypes.set(u.source, list.set(name, def.sig));
        continue;
      }
      if (u.isPointedAt || (u.sig === def.sig && overlay === undefined)) continue;
      const what = lost(def.sig, u.sig);
      if (what) wrong.push(`${what}\t${name}\t${def.sig} in ${def.source}\t${u.sig} in ${u.source}`);
      const to = adapterName(name, u.sig, overlay);
      if (!adapters.has(to)) adapters.set(to, adapter(name, def.sig, u.sig, { overlay }));
      const list = renames.get(u.source) ?? new Map<string, string>();
      renames.set(u.source, list.set(name, to));
    }
  }
  if (wrong.length)
    throw new Error(`calls that miss a value, 0 here but not in the original:\n${wrong.sort().join("\n")}`);
  mkdirSync(join(OUT, "renamed"), { recursive: true });
  for (const source of new Set([...renames.keys(), ...retypes.keys()])) {
    const from = objects.get(source) ?? "";
    const names = renames.get(source) ?? new Map<string, string>();
    const types = retypes.get(source) ?? new Map<string, Sig>();
    const to = join(OUT, "renamed", `${hash(from, ...[...names, ...types].flat())}.o`);
    if (!existsSync(to)) writeFileSync(to, changeImports(readFileSync(from), names, types));
    objects.set(source, to);
  }
  const asm = join(OUT, "adapters.s");
  writeFileSync(asm, [...adapters.values()].join("\n"));
  const assembled = spawnSync(
    join(LLVM, "clang"),
    ["--target=wasm32", "-c", asm, "-o", join(OUT, "adapters.o")],
    { encoding: "utf8" },
  );
  if (assembled.status !== 0) throw new Error(assembled.stderr.slice(0, 3000));

  // Data at its original address; and the functions the original's tables point at.
  const symbols = new Map<string, number>();
  const modules = new Map(config.map((m) => [m.name, m]));
  const functionAt = new Map<string, string>();
  for (const m of config)
    for (const s of m.symbols) {
      if (s.kind === "function") {
        functionAt.set(`${m.name}:${s.addr}`, s.name);
        // A stored Thumb pointer has its low bit set, unlike the symbol address.
        if (s.thumb) functionAt.set(`${m.name}:${s.addr + 1}`, s.name);
      } else if (!symbols.has(s.name) && !s.name.startsWith(".p__sinit")) symbols.set(s.name, s.addr);
    }
  const functions: { name: string; sig: Sig }[] = [];
  const index = new Map<string, number>();
  const unknown: string[] = [];
  const cleared: string[] = [];
  const fixups: Record<string, [number, number][]> = {};
  for (const m of config) {
    const list: [number, number][] = [];
    // Pointers inside a function are the original code's own constants.
    const code = m.symbols.filter((f) => f.kind === "function").sort((x, y) => x.addr - y.addr);
    const inCode = (a: number) => {
      let low = 0;
      for (let high = code.length; low < high; ) {
        const middle = (low + high) >> 1;
        if ((code[middle]?.addr ?? 0) <= a) low = middle + 1;
        else high = middle;
      }
      const f = code[low - 1];
      return f !== undefined && a < f.addr + f.size;
    };
    for (const p of m.pointers) {
      if (p.isCall || inCode(p.from)) continue;
      const name = functionAt.get(`${p.module}:${p.to}`);
      const slot = `${m.name}:${p.from.toString(16)} -> ${p.module}:${p.to.toString(16)}`;
      if (name === undefined) {
        if (p.module.includes(",") && p.module.split(",").some((o) => functionAt.has(`${o}:${p.to}`)))
          throw new Error(`${m.name}: which overlay's function does ${p.from.toString(16)} point at?`);
        // A code section can also contain named data, e.g. in overlay 29.
        const target = modules.get(p.module);
        if (
          target?.sections.some((s) => s.code && p.to >= s.start && p.to < s.end) &&
          !target.symbols.some((s) => s.addr === p.to && s.kind === "data")
        )
          unknown.push(`${slot} (no function symbol)`);
        continue;
      }
      const def = funcs.get(name);
      if (!def) {
        const reason = clearedPointer(m.name, p, name, { compiled, symbols, usedData });
        if (reason) cleared.push(`${slot} ${name}\t${reason}`);
        else unknown.push(`${slot} ${name}`);
        list.push([p.from, -1]);
        continue;
      }
      let i = index.get(name);
      if (i === undefined) {
        i = functions.length;
        index.set(name, i);
        functions.push({ name, sig: def.sig });
      }
      list.push([p.from, i]);
    }
    fixups[m.name] = list;
  }
  writeFileSync(
    join(OUT, "ds.o"),
    writeDsObject({
      base: DS_BASE,
      size: DS_SIZE,
      symbols: [...symbols].map(([name, addr]) => ({ name, addr })).filter((s) => s.addr >= DS_BASE),
      functions,
    }),
  );
  writeFileSync(join(OUT, "missing-functions.txt"), missing.sort().join("\n"));
  // Some files name data by its address where the original's own name is another.
  for (const name of usedData) {
    const addr = /^data_(?:ov\d+_)?([0-9a-f]{8})$/.exec(name)?.[1];
    if (addr && !symbols.has(name) && !dataDefs.has(name)) symbols.set(name, Number.parseInt(addr, 16));
  }
  const missingData = [...usedData].filter((n) => !dataDefs.has(n) && !symbols.has(n));
  writeFileSync(join(OUT, "missing-data.txt"), missingData.sort().join("\n"));
  writeFileSync(join(OUT, "inits.txt"), [...inits].map(([s, c]) => `${s}\t${c.join(",")}`).join("\n"));
  writeFileSync(join(OUT, "cleared-pointers.txt"), cleared.join("\n"));
  writeFileSync(join(OUT, "unknown-pointers.txt"), unknown.join("\n"));
  console.log(
    `${funcs.size} functions, ${symbols.size} original data symbols; ${adapters.size} adapters, ${missing.length} missing functions, ${missingData.length} missing data, ${cleared.length} cleared table entries, ${unknown.length} unknown pointers`,
  );

  if (missing.length || missingData.length || unknown.length)
    throw new Error(`Unresolved game symbols:\n${[...missing, ...missingData, ...unknown].join("\n")}`);

  const rsp = join(OUT, "objects.rsp");
  writeFileSync(rsp, [join(OUT, "ds.o"), join(OUT, "adapters.o"), ...objects.values()].join("\n"));
  const linked = join(OUT, "linked.wasm");
  const wasm = join(OUT, "game.wasm");
  const r = spawnSync(
    join(LLVM, "wasm-ld"),
    [
      "--no-entry",
      "--allow-multiple-definition",
      "--export-table",
      "--growable-table",
      "--stack-first",
      "-z",
      "stack-size=1048576",
      "--initial-memory=134217728",
      "--max-memory=134217728",
      "--export=ds_functions",
      "--export=__stack_pointer",
      "--export=gHost",
      "--export=gInput",
      "--export=gSaveMemory",
      "--export=gDrawn",
      "--export=gDrawnCount",
      "--export=DrawnHero",
      "--export=DrawnHeroState",
      "--export=gMovie",
      "--export=DisplayPages",
      "--export=write_portable",
      "--export=inn_book",
      "--export=inn_card",
      "--export=inn_receive",
      "--export=inn_credit",
      "--export=party_progress",
      "--export=party_progress_current",
      "--export=party_progress_size",
      "--export=party_return",
      "--export=party_field_ready",
      "--export=party_ready",
      "--export=party_join",
      "--export=party_pending",
      "--export=party_recap",
      "--export=party_suspend",
      "--export=party_record",
      ...(DEBUG ? ["--export-all"] : []), // so a test can call any function
      ...rewriteTargets(CHECKED).map((f) => `--export=${f}`),
      `@${rsp}`,
      "-o",
      linked,
    ],
    { encoding: "utf8", maxBuffer: 1 << 28 },
  );
  writeFileSync(join(OUT, "link.txt"), r.stderr);
  if (r.status !== 0) {
    console.log(
      r.stderr
        .split("\n")
        .filter((l) => l.includes("error"))
        .slice(0, 20)
        .join("\n"),
    );
    process.exit(1);
  }
  writeFileSync(linked, rewrite(readFileSync(linked), CHECKED));
  const optimized = spawnSync(
    join(LLVM, "wasm-opt"),
    [
      linked,
      "-g",
      "--enable-bulk-memory",
      "--enable-sign-ext",
      "--enable-nontrapping-float-to-int",
      "--enable-mutable-globals",
      // Tables call functions through types that differ in what they pass.
      "--fpcast-emu",
      ...(DEBUG ? ["--pass-arg=asyncify-asserts"] : []),
      // A context stops in these two and carries on later (server/src/console.ts).
      "--asyncify",
      "--pass-arg=asyncify-imports@env.host_switch,env.host_frame",
      ...(DEBUG ? [] : ["-O2"]),
      "-o",
      wasm,
    ],
    { encoding: "utf8" },
  );
  if (optimized.status !== 0) throw new Error(optimized.stderr.slice(0, 3000));
  writeFileSync(join(OUT, "game.json"), JSON.stringify({ fixups, functions: functions.map((f) => f.name) }));
  console.log(`linked ${relative(process.cwd(), wasm)}: ${(readFileSync(wasm).length / 1e6).toFixed(1)} MB`);
}

if (import.meta.main) link(await compile(), readConfig());
