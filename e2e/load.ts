/** Run with scripts/bench-load.sh in an isolated container. Count WebSocket bytes
 * on the receiving side, including framing, without spending a core decoding them. */
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { connect, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type ClientMessage, DISPLAY_VERSION, FRAME_MS } from "../packages/wire/src/messages.ts";
import { Accounts, openDatabase } from "../server/src/accounts.ts";
import { BUTTONS, loadProgram } from "../server/src/console.ts";
import { Game } from "../server/src/game.ts";
import { type Socket as Peer, start } from "../server/src/main.ts";
import { crc32, SLOT, sealed } from "../server/src/save.ts";
import { Visit } from "../server/src/visit.ts";
import { Commits, probe } from "./load-probe.ts";
import { direction, localLook, looks, validate } from "./load-validation.ts";

const [mode, count, duration, ...flags] = Bun.argv.slice(2);
const players = Number(count),
  size = Number(duration),
  fixed = flags.includes("--ticks"),
  validation = flags.includes("--validate"),
  plain = flags.includes("--plain"),
  mixed = flags.includes("--mixed");
if (
  !["solo", "crowd", "split", "party", "field"].includes(mode ?? "") ||
  !Number.isInteger(players) ||
  players < 1 ||
  players > 100 ||
  (mode === "split" && players % 2) ||
  (mode === "party" && players % 4) ||
  !Number.isSafeInteger(size) ||
  size < 1 ||
  flags.some((f) => f !== "--ticks" && f !== "--mixed" && f !== "--plain" && f !== "--validate") ||
  new Set(flags).size !== flags.length
)
  throw Error(
    "scripts/bench-load.sh [--local|--large] [--disk] solo|crowd|split|party|field 1-100 duration [--ticks] [--mixed] [--plain] [--validate] (even for split, multiples of 4 for party)",
  );
const groupSize = mode === "split" ? players / 2 : players;
const town = mode === "crowd" || mode === "split";
if (validation && (!fixed || !town || groupSize < 2))
  throw Error("--validate requires --ticks and at least two players per town");
const { DQIX_ROM = "", DQIX_PARTY_SAVES = "" } = process.env;
if (
  DQIX_PARTY_SAVES !== join(import.meta.dir, "../fixtures") ||
  DQIX_ROM !== join(DQIX_PARTY_SAVES, "game.nds")
)
  throw Error("Run through scripts/bench-load.sh with staged fixtures");
const program = loadProgram(DQIX_ROM);
const dir = mkdtempSync(join(tmpdir(), "load-"));
mkdirSync(join(dir, "assets"));
const db = openDatabase(join(dir, "test.sqlite"));
const accounts = new Accounts(db);
const sockets: Socket[] = [];
let server: ReturnType<typeof start> | undefined;
const frame = db.query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?");
function send(socket: Socket, message: ClientMessage) {
  const bytes = Buffer.from(JSON.stringify(message));
  if (bytes.length > 125) throw Error("Oversized test command");
  const mask = randomBytes(4);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (bytes[i] ?? 0) ^ (mask[i % 4] ?? 0);
  socket.write(Buffer.concat([Buffer.from([129, 128 | bytes.length]), mask, bytes]));
}
// Restore the same starting checkpoint for every copy of a fixture. Each
// socket still opens a separate game and writes its own input journal.
const templates = new Map<string, string>();
const expected = new Map<string, bigint>();
const users: { token: string; hero: string }[] = [];
async function seed(index: number) {
  const townSave = mode === "split" && index >= players / 2 ? "0" : "t0";
  const fixture = mode === "party" || mode === "field" ? `f${index % 4}` : townSave;
  const save = readFileSync(join(DQIX_PARTY_SAVES, `${fixture}.sav`));
  // Use real gear from three other character records, then a lightly
  // equipped Hero. Change the private buffer only and reseal both slots.
  const variant = mixed ? index % 5 : 0;
  if (variant) {
    for (const offset of [0, SLOT]) {
      const slot = save.subarray(offset, offset + SLOT);
      const hero = slot.readUInt8(7572);
      if (hero + 3 >= 13 || !sealed(save, offset)) throw Error("Unexpected party fixture");
      const gear = 136 + 572 * hero + 352;
      const source = gear + 572 * variant;
      if (variant === 4) slot.writeUInt32LE(0, gear + 14);
      else slot.copy(slot, gear, source, source + 28);
      slot.writeUInt32LE(crc32(slot.subarray(136, 28644)), 132);
    }
  }
  const key = fixture + variant;
  const { id, code } = accounts.provision(save);
  const hero = accounts.list(id)[0]?.id,
    token = accounts.signIn(code);
  if (!hero || !token) throw Error("No benchmark account");
  // Reproduce autosave and checkpoint collisions on each run.
  probe.phases.set(hero, Number(Bun.hash(String(index)) & 0xffffffn));
  users.push({ token, hero });
  const first = templates.get(key);
  if (first) {
    const look = expected.get(first);
    if (look !== undefined) expected.set(hero, look);
    db.query("INSERT INTO games SELECT ?,version,frame,checkpoint,held FROM games WHERE hero=?").run(
      hero,
      first,
    );
    db.query("INSERT INTO snapshots SELECT ?,state FROM snapshots WHERE hero=?").run(hero, first);
    db.query("INSERT INTO snapshot_parts SELECT ?,part,data FROM snapshot_parts WHERE hero=?").run(
      hero,
      first,
    );
    db.query("INSERT INTO profiles SELECT ?,name,level,vocation,updated FROM profiles WHERE hero=?").run(
      hero,
      first,
    );
    db.query("INSERT INTO canvassed SELECT ?,player FROM canvassed WHERE hero=?").run(hero, first);
    // Let the server restore this copy once, when its socket opens.
    return;
  }
  const game = await Game.open(db, program, hero, save);
  for (let i = 0; i < 2000 && !game.console.game.party_ready(0); i++)
    game.advance({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
  if (!game.console.game.party_ready(0)) throw Error("No field control");
  game.checkpoint();
  if (town) {
    const look = localLook(game);
    if (look === undefined) throw Error("No local Hero in town fixture");
    expected.set(hero, look);
  }
  if (mode !== "party") templates.set(key, hero);
  return game;
}
async function prepare() {
  for (let i = 0; i < players; ) {
    const host = await seed(i++);
    if (mode !== "party") continue;
    const first = await seed(i++);
    if (!host || !first) throw Error("Missing Visit members");
    const group = Visit.start(host, first);
    for (let slot = 2; slot < 4; slot++) {
      const guest = await seed(i++);
      if (!guest) throw Error("Missing Visit guest");
      for (
        let k = 0;
        k < 1200 && ![...group.seats.values()].every((g) => g.console.game.party_ready(slot));
        k++
      )
        group.advance([]);
      group.join(guest);
    }
    for (let f = 0; f < 600; f++) group.advance([]);
  }
}
const round = (x: number) => Math.round(x * 100) / 100;
// RSS excludes the database on tmpfs. Docker charges both against the same
// memory limit. Older kernels don't expose a cgroup peak.
function containerPeakMiB() {
  if (!process.env.DQIX_LOAD_MIB) return null;
  try {
    return round(Number(readFileSync("/sys/fs/cgroup/memory.peak", "utf8")) / 2 ** 20);
  } catch {
    return null;
  }
}
function quantiles(samples: number[]) {
  const values = samples.toSorted((a, b) => a - b);
  const at = (p: number) => round(values[Math.ceil(values.length * p) - 1] ?? 0);
  return { p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}
// A short uncompressed text frame is a FIFO barrier. Exclude its two-byte
// header and payload. The last compressed picture can straddle TCP reads.
function drain(socket: Socket, peer: Peer) {
  const marker = randomBytes(16).toString("hex");
  return new Promise<number>((resolve, reject) => {
    let tail = "";
    const timeout = setTimeout(() => reject(Error("Timed out draining pictures")), 5000);
    function receive(chunk: Buffer) {
      tail = (tail + chunk.subarray(-marker.length).toString("latin1")).slice(-marker.length);
      if (tail !== marker) return;
      clearTimeout(timeout);
      socket.off("data", receive);
      resolve(socket.bytesRead - marker.length - 2);
    }
    socket.on("data", receive);
    peer.send(marker, false);
  });
}

try {
  await prepare();
  Bun.gc(true);
  server = start(program, accounts, { port: 0, site: dir, seats: Math.max(4, players) });
  if (validation) {
    await validate({ url: server.url, program, users, groupSize, mixed, plain, size, frames, expected });
  } else await measure(server.url);
} finally {
  for (const socket of sockets) socket.destroy();
  await server?.stop();
  db.close();
  rmSync(dir, { recursive: true });
}

function frames() {
  return users.map((u) => frame.get(u.hero)?.frame ?? 0);
}

async function measure({ host, origin, port }: URL) {
  // Early connections can exceed the server's 15 s idle limit while later
  // Heroes restore. Keep them alive over their real sockets during setup.
  let heartbeat = performance.now();
  function keepAlive() {
    const now = performance.now();
    if (now - heartbeat < 2000) return;
    for (const s of sockets) send(s, { type: "heartbeat" });
    heartbeat = now;
  }
  for (const { hero, token } of users) {
    const socket = connect(Number(port), "127.0.0.1");
    sockets.push(socket);
    socket.setNoDelay(true);
    socket.write(
      [
        `GET /game?display=${DISPLAY_VERSION}&poses=${plain ? "0" : "1&local=1"}&hero=${hero} HTTP/1.1`,
        `Host: ${host}`,
        `Origin: ${origin}`,
        `Cookie: session=${token}`,
        "Connection: Upgrade",
        "Upgrade: websocket",
        "Sec-WebSocket-Version: 13",
        `Sec-WebSocket-Key: ${randomBytes(16).toString("base64")}`,
        "Sec-WebSocket-Extensions: permessage-deflate; client_max_window_bits",
        "",
        "",
      ].join("\r\n"),
    );
    await new Promise<void>((ok, bad) => {
      let header = "";
      function handshake(data: Buffer) {
        header += data.toString("latin1");
        if (!header.includes("\r\n\r\n")) return;
        socket.off("data", handshake);
        if (!/^HTTP\/1.1 101 /.test(header) || !/sec-websocket-extensions:.*permessage-deflate/i.test(header))
          bad(Error(`Player ${sockets.length} upgrade or compression failed: ${header.split("\r\n")[0]}`));
        else ok();
      }
      socket.on("data", handshake);
      socket.once("error", bad);
      socket.once("close", () => bad(Error("Closed on upgrade")));
    });
    socket.resume();
    if (mode !== "solo") send(socket, { type: "online" });
    keepAlive();
  }

  const baseline = frames();
  let seats: { peer: Peer; socket: Socket; held: number; number: number }[] = [];
  let tick = 0;
  let failure: unknown;
  const warmup = fixed ? 480 : 240;
  const work: number[] = [],
    gaps: number[] = [],
    checkpointWork: number[] = [];
  let previousEnd = 0;
  let begin = 0;
  let done = false;
  const check = () => {
    if (failure) throw failure;
    if (sockets.some((s) => s.destroyed)) throw Error("Disconnected during load");
  };
  const drainAll = () => Promise.all(seats.map(({ socket, peer }) => drain(socket, peer)));
  function move(phase: number) {
    seats.forEach((seat, i) => {
      const buttons = direction(phase, i);
      if (seat.held === buttons) return;
      seat.held = buttons;
      const input = { type: "input", number: ++seat.number, buttons } as const;
      // Wall mode uses real inbound packets. Equal work must place each edge
      // on the same tick regardless of network scheduling and CPU saturation.
      if (!fixed) send(seat.socket, input);
      else if (!seat.peer.data.controls.queue(input)) throw Error("Rejected test input");
    });
  }
  probe.tick = (connected, advance) => {
    if (failure || done || (!begin && tick === warmup)) return;
    try {
      if (!seats.length) {
        const ready = users.map((u) => connected.get(u.hero));
        if (!ready.every((p): p is Peer => !!p?.data.game && (mode === "solo" || !!p.data.online))) return;
        seats = ready.map((peer, i) => {
          const socket = sockets[i];
          if (!socket) throw Error("Missing test socket");
          return { peer, socket, held: 0, number: 0 };
        });
      }
      const start = performance.now();
      const before = probe.checkpoints;
      if (fixed) move(tick);
      advance();
      tick++;
      const end = performance.now();
      if (begin) {
        commits.closeWindows(end - begin);
        probe.timings.finishTick();
        work.push(end - start);
        gaps.push(end - previousEnd);
        if (probe.checkpoints !== before) checkpointWork.push(end - start);
        done = fixed ? tick === warmup + size : end - begin >= size * 1000;
      }
      previousEnd = end;
    } catch (error) {
      failure = error;
    }
  };
  const connecting = performance.now();
  async function poll() {
    check();
    const now = performance.now();
    if (now - (previousEnd || connecting) > 120000) throw Error(`No progress at tick ${tick}`);
    if (fixed || !seats.length) keepAlive();
    else move(Math.floor((now - connecting) / FRAME_MS));
    await Bun.sleep(5);
  }
  while (tick < warmup) await poll();
  check();
  const startFrames = frames();
  if (startFrames.some((f, i) => f - (baseline[i] ?? 0) !== warmup))
    throw Error(`Unequal warmup, ${probe.backpressure} pictures skipped for backpressure`);
  const games = seats.map(({ peer }) => {
    if (!peer.data.game) throw Error("Missing console");
    return peer.data.game;
  });
  const appearances = looks(games, groupSize, mixed, expected);
  await drainAll();
  const startBytes = sockets.map((s) => s.bytesRead);
  let bytes = startBytes;
  const rates: number[] = [];
  const commits = new Commits(games);
  probe.committed = (games, now) => commits.record(now - begin, games);
  let peak = process.memoryUsage.rss();
  const initialInputs = seats.map(({ peer }) => peer.data.controls.number);
  probe.reset();
  const cpu = process.cpuUsage();
  begin = performance.now();
  previousEnd = begin;
  let last = begin;
  while (!done) {
    await poll();
    const stamp = performance.now();
    if (stamp - last >= 1000 || done) {
      peak = Math.max(peak, process.memoryUsage.rss());
      if (stamp - last >= 500 || !rates.length) {
        rates.push(
          ...sockets.map((s, i) => ((s.bytesRead - (bytes[i] ?? 0)) * 1000) / (stamp - last) / 1024),
        );
        bytes = sockets.map((s) => s.bytesRead);
        last = stamp;
      }
    }
  }
  check();
  const minInputs = Math.min(
    ...seats.map(({ peer }, i) => peer.data.controls.number - (initialInputs[i] ?? 0)),
  );
  const endBytes = await drainAll();
  check();
  const elapsed = (previousEnd - begin) / 1000;
  const spent = process.cpuUsage(cpu);
  const cpuSeconds = (spent.user + spent.system) / 1e6;
  const played = frames().map((f, i) => f - (startFrames[i] ?? 0));
  const delivered = endBytes.map((b, i) => b - (startBytes[i] ?? 0));
  if (fixed && (played.some((n) => n !== size) || probe.pictures !== players * size))
    throw Error(`Incomplete fixed run, ${probe.backpressure} pictures skipped for backpressure`);
  if (!probe.pictures || played.some((n) => !n) || delivered.some((n) => n <= 0))
    throw Error("No delivered game frames");
  if (fixed)
    probe.checkSaves(
      users.map((u) => u.hero),
      size,
      town || mode === "solo",
    );
  if (plain && probe.animated) throw Error("Unexpected compact models in plain mode");
  if (mode === "solo" && probe.ghosts) throw Error("Unexpected remote actors in solo");
  if (fixed && town) {
    const expected = groupSize - 1;
    if (probe.minGhosts !== expected || probe.maxGhosts !== expected)
      throw Error(
        `Expected ${expected} remote actors per picture, saw ${probe.minGhosts} to ${probe.maxGhosts}`,
      );
  }
  const commitGapMs = [...commits.players].map(([hero, player]) => {
    if (frame.get(hero)?.frame !== player.frame) throw Error("Missing commit instrumentation");
    return player.gaps.length ? quantiles(player.gaps) : null;
  });
  const elapsedMsPerActiveTick = Object.fromEntries(
    [...probe.timings.samples].map(([phase, { calls, ticks }]) => [
      phase,
      { calls, ticks: ticks.length, total: round(ticks.reduce((sum, n) => sum + n, 0)), ...quantiles(ticks) },
    ]),
  );
  for (const phase of ["drawing", "visibility", "encode", "send"] as const) {
    if (probe.timings.samples.get(phase)?.calls !== probe.pictures) throw Error(`Incomplete ${phase} timing`);
  }
  if (!plain && town && groupSize > 1 && !probe.motions) throw Error("No motion attempts in compact crowd");
  const ratesAtFullSpeed = played.map((n, i) => ((delivered[i] ?? 0) * 1000) / (FRAME_MS * n * 1024));
  console.log(
    JSON.stringify({
      mode,
      local: process.env.DQIX_LOAD_LOCAL === "1",
      storage: process.env.DQIX_LOAD_STORAGE ?? "host",
      memoryLimitMiB: Number(process.env.DQIX_LOAD_MIB) || null,
      players,
      mixed,
      plain,
      motionCalls: probe.motions,
      motionFallbacks: probe.fallbacks,
      quickSaves: probe.quickSaves,
      commitGapMs,
      elapsedMsPerActiveTick,
      warmupLooks: appearances[0],
      appearances,
      clock: fixed ? "ticks" : "wall",
      warmup,
      seconds: round(elapsed),
      ticksPlayed: Math.min(...played),
      maxTicks: Math.max(...played),
      minInputs,
      pictures: probe.pictures,
      backpressure: probe.backpressure,
      missingArt: probe.missingArt,
      minGhosts: probe.minGhosts,
      maxGhosts: probe.maxGhosts,
      ghostsPerPicture: round(probe.ghosts / probe.pictures),
      animated: probe.animated,
      ordinary: probe.ghosts - probe.animated,
      minHz: round(Math.min(...played) / elapsed),
      windowsHz: commits.rates.length ? quantiles(commits.rates) : null,
      slowestWindow: commits.rates.length ? Math.min(...commits.rates) : null,
      workMs: quantiles(work),
      gapMs: quantiles(gaps),
      checkpoints: probe.checkpoints,
      checkpointTicks: checkpointWork.length,
      checkpointTickMs: checkpointWork.length ? quantiles(checkpointWork) : null,
      cpu: round(cpuSeconds / elapsed),
      cpuSeconds: round(cpuSeconds),
      cpuUsPerPlayerTick: round((cpuSeconds * 1e6) / played.reduce((a, b) => a + b)),
      peakMiB: round(peak / 2 ** 20),
      processPeakMiB: round(process.resourceUsage().maxRSS / 1024),
      containerPeakMiB: containerPeakMiB(),
      databaseMiB: round(statSync(db.filename).size / 2 ** 20),
      walMiB: round((statSync(`${db.filename}-wal`, { throwIfNoEntry: false })?.size ?? 0) / 2 ** 20),
      downBytes: delivered.reduce((a, b) => a + b),
      downKiB: quantiles(rates),
      simulatedKiB: quantiles(ratesAtFullSpeed),
      meanKiB: round(ratesAtFullSpeed.reduce((sum, rate) => sum + rate, 0) / players),
    }),
  );
}
