import { ArtReader } from "../packages/wire/src/art.ts";
import {
  BITS,
  COLOURS,
  formatOf,
  type Ghost,
  heightOf,
  PALETTES,
  texturePaletteSlots,
  textureSlots,
  widthOf,
} from "../packages/wire/src/ghost.ts";
import { expandConfigs } from "../packages/wire/src/hero.ts";
import { type ClientMessage, DISPLAY_VERSION } from "../packages/wire/src/messages.ts";
import { DRAW_FROM_MEMORY } from "../packages/wire/src/picture.ts";
import { Decoder } from "../packages/wire/src/stream.ts";
import { BUTTONS, type Program } from "../server/src/console.ts";
import type { Game } from "../server/src/game.ts";
import type { Socket } from "../server/src/main.ts";
import { shownBy } from "../server/src/picture.ts";
import { probe } from "./load-probe.ts";

export function direction(phase: number, index: number) {
  return (phase + index * 7) % 48 < 24 ? BUTTONS.right : BUTTONS.left;
}

// Compare the meshes and materials actually referenced, in draw order. Camera,
// joint matrices and mesh addresses differ between local and remote drawings.
export function appearance(
  drawing: Uint32Array,
  mesh: (id: number, size: number) => Uint8Array | undefined,
  texture: (key: number, size: number) => Uint8Array | undefined,
) {
  let hash = 0n,
    image = 0,
    meshes = 0;
  function add(data: Uint8Array | undefined, size: number) {
    if (!data || !size || data.length < size) throw Error("Incomplete appearance");
    hash = Bun.hash(data.subarray(0, size), hash);
  }
  for (let i = 0; i < drawing.length; ) {
    const header = drawing[i] ?? 0;
    const value = drawing[i + 1] ?? 0;
    if (header === (0x200 | DRAW_FROM_MEMORY)) {
      const size = drawing[i + 2] ?? 0;
      add(mesh(value, size), size);
      meshes++;
    }
    if (header === 0x12a) {
      image = value;
      const size = (widthOf(image) * heightOf(image) * (BITS[formatOf(image)] ?? 0)) / 8;
      if (size) add(texture((image & 0xffff) << 3, size), size);
    }
    if (header === 0x12b) {
      const format = formatOf(image);
      const size = (COLOURS[format] ?? 0) * 2;
      if (size) add(texture(PALETTES + ((value & 0x1fff) << (format === 2 ? 3 : 4)), size), size);
    }
    i += 1 + (header >>> 8);
  }
  if (!meshes) throw Error("No visible meshes");
  return hash;
}

// Read each fixture's own local picture before any peer visibility or projection.
export function localLook({ console: c, frame }: Game, picture = shownBy(c, frame)) {
  const { scene, drawing } = picture;
  if (!scene.hero) return;
  const control = c.memory.subarray(0x04000240, 0x04000247);
  const dots = textureSlots(control),
    colours = texturePaletteSlots(control);
  const read = (at: number, size: number) => c.memory.subarray(at, at + size);
  return appearance(expandConfigs(drawing).subarray(...scene.hero), read, (key, size) => {
    const palette = key >= PALETTES;
    const span = palette ? 0x4000 : 0x20000;
    const offset = palette ? key - PALETTES : key;
    const bank = (palette ? colours : dots)[Math.floor(offset / span)];
    if (bank === undefined || bank < 0 || (offset % span) + size > span)
      throw Error("Unsupported fixture texture");
    return read(0x06800000 + bank + (offset % span), size);
  });
}

export function checkActors(
  expected: ReadonlyMap<string, bigint>,
  ids: readonly string[],
  ghosts: readonly Ghost[],
) {
  if (ids.length !== expected.size || ghosts.length !== ids.length) throw Error("Missing or extra actor");
  const seen = new Set<string>();
  for (const [i, id] of ids.entries()) {
    const model = ghosts[i];
    if (!model || seen.has(id) || !expected.has(id)) throw Error("Duplicate or unauthorized actor");
    seen.add(id);
    const look = appearance(
      model.drawing,
      (key) => model.lists.get(key),
      (key) => model.textures.get(key),
    );
    if (look !== expected.get(id)) throw Error(`Wrong appearance at slot ${i}`);
  }
}

export function looks(
  games: Game[],
  groupSize: number,
  mixed: boolean,
  expected: ReadonlyMap<string, bigint>,
) {
  const counts = [];
  const places = new Set<number>();
  const town = expected.size > 0;
  for (let offset = 0; offset < games.length; offset += groupSize) {
    const variants = new Set<bigint>();
    const group = games.slice(offset, offset + groupSize);
    let place: number | undefined;
    for (const [i, game] of group.entries()) {
      const picture = shownBy(game.console, game.frame);
      place ??= picture.scene.place;
      if (town && (!place || places.has(place) || picture.scene.place !== place)) throw Error("Wrong town");
      const look = localLook(game, picture);
      if (look === undefined) {
        if (town) throw Error("Missing town Hero");
        continue;
      }
      if (i < 5) variants.add(look);
      if (town && expected.get(game.hero) !== look) throw Error("Warmup appearance does not match fixture");
    }
    if (mixed && town && variants.size !== Math.min(groupSize, 5))
      throw Error("Missing expected town appearances");
    if (place) places.add(place);
    counts.push(variants.size);
  }
  return counts;
}

// A separate pass. Gate the same deterministic edges on receipt over real
// sockets, and let both sampled viewers per town consume every delta in order.
export async function validate({
  url,
  program,
  users,
  groupSize,
  mixed,
  plain,
  size,
  frames,
  expected,
}: {
  url: URL;
  program: Program;
  users: { hero: string; token: string }[];
  groupSize: number;
  mixed: boolean;
  plain: boolean;
  size: number;
  frames: () => number[];
  expected: ReadonlyMap<string, bigint>;
}) {
  const Client = WebSocket as typeof WebSocket &
    (new (
      url: string,
      options: Bun.WebSocketOptions,
    ) => WebSocket);
  const start = frames();
  const warmup = 480;
  let peers: ReadonlyMap<string, Socket> = new Map();
  let tick = 0,
    limit = 0,
    failure: unknown;
  let hidden = false,
    reconnecting = false;
  let appearances: number[] = [];
  let decoded = 0,
    transitionFrames = 0,
    animated = 0,
    ordinary = 0;
  function connect(i: number) {
    const user = users[i];
    if (!user) throw Error("Missing fixture");
    const { hero, token } = user;
    const decoder = i % groupSize < 2 ? new Decoder(new ArtReader(program.rom)) : undefined;
    if (decoder) probe.sampled.set(hero, -1);
    const socket = new Client(
      `${url.origin.replace("http", "ws")}/game?display=${DISPLAY_VERSION}&poses=${plain ? "0" : "1&local=1"}&hero=${hero}`,
      { headers: { origin: url.origin, cookie: `session=${token}` } },
    );
    const send = (message: ClientMessage) => socket.send(JSON.stringify(message));
    const player = { hero, socket, send, held: 0, number: 0, ack: 0, received: tick, audience: "", decoder };
    let firstPicture = true;
    socket.binaryType = "arraybuffer";
    socket.onopen = () => send({ type: "online" });
    socket.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
      if (failure) return;
      try {
        if (typeof data === "string") {
          const event = JSON.parse(data);
          if (event.type === "roster") player.audience = event.audience;
          return;
        }
        if (!player.decoder) return;
        const update = player.decoder.decode(new Uint8Array(data));
        const background = firstPicture && update.frame === 0;
        firstPicture = false;
        if (background) {
          checkActors(new Map(), update.scene.ghosts ?? [], update.ghosts);
          if (update.input) throw Error("Unexpected background acknowledgement");
          return;
        }
        player.received++;
        if (
          player.received !== tick ||
          update.frame !== (start[i] ?? 0) + tick ||
          update.input !== player.ack
        )
          throw Error(
            `Unexpected frame or input acknowledgement (${update.frame}, ${update.input} vs ${player.ack})`,
          );
        if (tick < warmup) return;
        const visible = new Map<string, bigint>();
        const offset = i - (i % groupSize);
        for (let j = offset; j < offset + groupSize; j++) {
          if (i === j || (hidden && (i === 0 || j === 0))) continue;
          const other = users[j]?.hero;
          const look = other && expected.get(other);
          if (!other || typeof look !== "bigint") throw Error("No fixture appearance");
          visible.set(other, look);
        }
        checkActors(visible, update.scene.ghosts ?? [], update.ghosts);
        const poses = update.ghosts.filter((actor) => actor.pose).length;
        if (poses !== probe.sampled.get(hero)) throw Error("Compact/ordinary count mismatch");
        probe.sampled.set(hero, -1);
        if (plain && poses) throw Error("Unexpected compact actor");
        if (tick <= warmup || tick > warmup + size) {
          transitionFrames++;
          return;
        }
        decoded++;
        animated += poses;
        ordinary += update.ghosts.length - poses;
      } catch (error) {
        failure = Error(`Viewer ${i + 1}, tick ${tick}: ${error}`);
      }
    };
    return player;
  }
  const players = users.map((_, i) => connect(i));
  const ready = () => players.every((p) => peers.get(p.hero)?.data.online && peers.get(p.hero)?.data.game);
  const caughtUp = () => players.every((p) => !p.decoder || p.received === tick);
  probe.tick = (connected, advance) => {
    peers = connected;
    if (failure || tick >= limit || !ready() || !caughtUp()) return;
    try {
      if (tick < warmup + size) {
        for (const [i, p] of players.entries()) {
          const buttons = direction(tick, i);
          if (p.held !== buttons) {
            p.held = buttons;
            p.send({ type: "input", number: ++p.number, buttons });
          }
        }
        if (players.some((p) => probe.received.get(p.hero) !== p.number)) return;
        // The server holds the first edge for two frames, even if a reversal arrives immediately.
        if (tick !== 1) for (const p of players) p.ack = p.number;
      }
      advance();
      tick++;
      if (tick === warmup) {
        const games = players.map((p) => {
          const game = peers.get(p.hero)?.data.game;
          if (!game) throw Error("Missing game");
          return game;
        });
        appearances = looks(games, groupSize, mixed, expected);
        probe.reset();
      }
    } catch (error) {
      failure = error;
    }
  };
  async function until(done: () => boolean) {
    let last = tick,
      since = performance.now(),
      heartbeat = since;
    for (;;) {
      if (failure) throw failure;
      if (players.some((p, i) => p.socket.readyState >= WebSocket.CLOSING && !(reconnecting && i === 0)))
        throw Error("Disconnected during validation");
      if (done()) return;
      const now = performance.now();
      if (last !== tick) {
        last = tick;
        since = now;
      }
      if (now - since > 120000) throw Error(`No progress at validation tick ${tick}`);
      if (now - heartbeat > 2000) {
        for (const p of players) if (p.socket.readyState === WebSocket.OPEN) p.send({ type: "heartbeat" });
        heartbeat = now;
      }
      await Bun.sleep(5);
    }
  }
  async function run(to: number) {
    limit = to;
    await until(() => tick === limit && caughtUp());
  }
  try {
    await run(warmup + size);
    if (frames().some((f, i) => f !== (start[i] ?? 0) + tick)) throw Error("Unexpected committed frames");
    probe.checkSaves(
      users.map((u) => u.hero),
      size,
      true,
    );
    const { checkpoints, quickSaves, motions, fallbacks } = probe;
    const sampled = probe.sampled.size * size;
    if (decoded !== sampled || animated + ordinary !== sampled * (groupSize - 1))
      throw Error("Incomplete validation");
    if (!plain && !motions) throw Error("No motion attempts in compact crowd");
    const first = players[0];
    if (!first) throw Error("Missing viewer");
    first.send({ type: "privacy", audience: "nobody" });
    await until(() => first.audience === "nobody");
    hidden = true;
    await run(tick + 1);
    // Reopen with empty decoder history and reset input numbering.
    reconnecting = true;
    first.socket.close();
    await until(() => !peers.has(first.hero));
    players[0] = connect(0);
    reconnecting = false;
    await run(tick + 1);
    players[0].send({ type: "privacy", audience: "everyone" });
    await until(() => players[0]?.audience === "everyone");
    hidden = false;
    await run(tick + 1);

    console.log(
      JSON.stringify({
        validation: true,
        players: users.length,
        groupSize,
        mixed,
        plain,
        appearances,
        warmup,
        ticks: size,
        decoded,
        transitionFrames,
        motionCalls: motions,
        motionFallbacks: fallbacks,
        animated,
        ordinary,
        checkpoints,
        quickSaves,
        reconnected: true,
        privacy: true,
      }),
    );
  } finally {
    for (const p of players) p.socket.close();
  }
}
