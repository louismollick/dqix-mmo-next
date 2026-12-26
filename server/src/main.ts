import { mkdirSync, readdirSync, statSync } from "node:fs";
import { treasureTables } from "@dqix/rom/treasure";
import { DISPLAY_VERSION, FRAME_MS } from "@dqix/wire/messages";
import { Encoder, type ModelDeltas } from "@dqix/wire/stream";
import type { ServerWebSocket } from "bun";
import { Accounts, externalDatabase, openDatabase, SESSION_SECONDS } from "./accounts.ts";
import { announcement, type MapFirst, readCollection, registry } from "./collection.ts";
import { type Language, loadProgram, type Program } from "./console.ts";
import type { Game } from "./game.ts";
import { FieldModels } from "./ghost.ts";
import { Controls, parseMessage } from "./input.ts";
import { Online } from "./online.ts";
import { shownBy } from "./picture.ts";
import { previousReleases, type Release, releaseFor } from "./releases.ts";
import { summarize } from "./save.ts";
import { restock, shopWeek } from "./shop.ts";
import { identityProvider, type SignIn, sessionCookie } from "./signin.ts";
import type { Visit } from "./visit.ts";

type Connection = {
  compatible: boolean;
  language: Language;
  token: string;
  hero: string;
  controls: Controls;
  encoder: Encoder;
  innTick: number;
  game?: Game;
  visit?: Visit;
  skipping?: boolean;
  online?: boolean;
  retired?: boolean;
  roster?: string;
  lastSocial: number;
  credit: number;
  listen: boolean;
  lastMessage: number;
  allowance: number;
};
export type Socket = ServerWebSocket<Connection>;

const error = (status: number, message: string) => new Response(message, { status });
const json = (value: unknown) => Response.json(value, { headers: { "Cache-Control": "no-store" } });
const cookie = (token: string, maxAge: number, secure: boolean) =>
  new Response(null, {
    status: 204,
    headers: {
      "Set-Cookie": sessionCookie(token, maxAge, secure),
    },
  });

/** Loopback only. Public access needs the separate preview gate and a reviewed content stream. */
export function start(
  program: Program,
  accounts: Accounts,
  options: {
    port: number;
    site: string;
    dictionaries?: string;
    illustration?: string;
    origin?: string;
    previous?: ReadonlyMap<string, Release>;
    login?: SignIn;
    seats?: number;
    metrics?: boolean;
  },
) {
  const { site, login } = options;
  if (options.origin !== login?.origin) throw new Error("Authentication origin mismatch");
  if (externalDatabase(accounts.db) !== !!login) throw new Error("Wrong sign-in mode for database");
  const versions = accounts.db
    .query<{ version: string }, []>(
      "SELECT DISTINCT version FROM games JOIN heroes ON hero=id WHERE deleted IS NULL",
    )
    .all();
  for (const { version } of versions) {
    if (version !== program.version && options.previous?.get(version)?.program.version !== version)
      throw new Error(`Missing previous game build ${version}`);
  }
  const art = program.art;
  const tables = treasureTables(program.rom);
  const sockets = new Map<string, Socket>();
  let innPhase = 0;
  const online = new Online(sockets, accounts, options.seats);
  let ticks = 0,
    missingArt = 0,
    stopped = 0;
  let lastReport = performance.now();
  let lastTick = lastReport;
  const files = new Map([["/", `${site}/index.html`]]);
  if (options.illustration) files.set("/landing/party.jpg", options.illustration);
  for (const entry of readdirSync(`${site}/assets`, { withFileTypes: true }))
    if (entry.isFile() && /\.(?:js|css|woff2?|svg)$/.test(entry.name))
      files.set(`/assets/${entry.name}`, `${site}/assets/${entry.name}`);

  function detach(socket: Socket) {
    online.disconnect(socket);
    if (sockets.get(socket.data.hero) === socket) sockets.delete(socket.data.hero);
  }

  const server = Bun.serve<Connection>({
    hostname: "127.0.0.1",
    port: options.port,
    maxRequestBodySize: 512,
    async fetch(request, server) {
      const url = new URL(request.url);
      const path = url.pathname;
      const origin = options.origin ?? server.url.origin;
      if (request.headers.get("host") !== new URL(origin).host) return error(403, "Wrong host");
      if (request.method === "GET") {
        const file = files.get(path);
        if (file)
          return new Response(Bun.file(file), {
            headers: { "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" },
          });
        if (path === "/healthz") {
          if (performance.now() - lastTick > 2000) return error(503, "Game loop stalled");
          try {
            accounts.db.query("SELECT 1 FROM games LIMIT 1").get();
            return new Response(null, { status: 204 });
          } catch {
            return error(503, "Storage unavailable");
          }
        }
        if (path === "/api/auth") return json({ provider: login?.provider ?? null });
        if (login && (path === "/api/sign-in" || path === "/api/callback"))
          return login.respond(url, new Bun.CookieMap(request.headers.get("cookie") ?? ""), accounts);
        if (path === "/api/online") return json({ count: sockets.size });
      }
      if ((request.method !== "GET" || path === "/game") && request.headers.get("origin") !== origin)
        return error(403, "Wrong origin");
      const secure = origin.startsWith("https:");
      const token =
        new Bun.CookieMap(request.headers.get("cookie") ?? "").get(secure ? "__Host-session" : "session") ??
        "";
      if (path === "/api/session" && request.method === "POST") {
        if (login) return error(403, "Preview codes are disabled");
        const key = accounts.signIn((await request.text()).trim());
        return key ? cookie(key, SESSION_SECONDS, secure) : error(401, "Invalid sign-in code");
      }
      const account = accounts.authenticate(token);
      if (!account) return error(401, "Sign in to play");
      // Only public dictionary releases staged by the operator. A lookup
      // itself never leaves the browser.
      const dictionary = /^\/api\/dictionaries\/([0-3])$/.exec(path);
      if (request.method === "GET" && dictionary && options.dictionaries) {
        const file = Bun.file(`${options.dictionaries}/${dictionary[1]}.zip`);
        if (!(await file.exists())) return error(404, "Dictionary unavailable");
        return new Response(file, {
          headers: { "Content-Type": "application/zip", "X-Content-Type-Options": "nosniff" },
        });
      }
      if (path === "/api/session" && request.method === "DELETE") {
        accounts.signOut(token);
        for (const socket of sockets.values())
          if (socket.data.token === token) {
            detach(socket);
            socket.close(4001, "Signed out");
          }
        return cookie("", 0, secure);
      }
      if (path === "/api/registry" && request.method === "GET") return json(registry(accounts.db));
      if (path === "/api/heroes") {
        if (request.method === "GET") {
          const response = json(accounts.list(account));
          if (program.sales) response.headers.set("X-Dqvc-Restock", String(restock(shopWeek())));
          return response;
        }
        if (request.method === "POST") {
          const created = accounts.create(account);
          return created ? json(created) : error(409, "All four Hero slots are occupied");
        }
      }
      const hero =
        path === "/game"
          ? url.searchParams.get("hero")
          : /^\/api\/heroes\/([a-f0-9-]+)(?:\/(?:save|collection))?$/.exec(path)?.[1];
      if (!hero) return error(404, "Not found");
      const row = accounts.hero(account, hero);
      if (!row) return error(404, "Hero not found");
      if (path === "/game" && request.method === "GET") {
        const compatible = url.searchParams.get("display") === DISPLAY_VERSION;
        if (compatible && !online.admits(hero)) return error(503, "Server full");
        if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
          return error(400, "Expected WebSocket");
        const language = Number(url.searchParams.get("language") ?? 1);
        if (language !== 1 && language !== 2 && language !== 3 && language !== 4 && language !== 5)
          return error(400, "Unknown language");
        const data: Connection = {
          compatible,
          language,
          token,
          hero,
          controls: new Controls(),
          encoder: new Encoder(
            art,
            () => {
              missingArt++;
            },
            url.searchParams.get("poses") === "1" && (url.searchParams.get("local") === "1" ? "local" : true),
          ),
          innTick: innPhase,
          listen: true,
          lastMessage: Date.now(),
          allowance: 120,
          lastSocial: Date.now(),
          credit: 6,
        };
        if (!server.upgrade(request, { data })) return error(400, "Invalid upgrade");
        // Walk all 60 offsets, spacing simultaneous connections apart.
        innPhase = (innPhase + 23) % 60;
        return;
      }
      if (path === `/api/heroes/${hero}/collection` && request.method === "GET") {
        const profile = row.save && summarize(row.save);
        const collection = row.save && readCollection(row.save);
        return json(profile && collection ? { hero: profile, collection } : null);
      }
      if (path === `/api/heroes/${hero}/save` && request.method === "GET")
        return row.save
          ? new Response(new Uint8Array(row.save), {
              headers: {
                "Cache-Control": "no-store",
                "Content-Disposition": "attachment; filename=hero.sav",
              },
            })
          : error(404, "No save yet");
      if (path === `/api/heroes/${hero}` && request.method === "DELETE") {
        if (sockets.has(hero)) return error(409, "Close the game first");
        if (!accounts.remove(account, hero)) return error(409, "Finish the Visit first");
        return new Response(null, { status: 204 });
      }
      return error(404, "Not found");
    },
    websocket: {
      maxPayloadLength: 1024,
      backpressureLimit: 512 << 10,
      closeOnBackpressureLimit: true,
      perMessageDeflate: { compress: "32KB", decompress: false },
      async open(socket) {
        const { hero, token } = socket.data;
        const account = accounts.authenticate(token);
        const row = account && accounts.hero(account, hero);
        if (!row) return socket.close(4001, "Sign in to play");
        // A failed HTTP upgrade looks like a dropped connection to the old
        // page. Give it a terminal close reason before it takes over a Hero.
        if (!socket.data.compatible) return socket.close(4003, "Refresh the page to update the game");
        const old = sockets.get(hero);
        if (!online.admits(hero)) return socket.close(4003, "Server full");
        sockets.set(hero, socket);
        if (old) online.disconnect(old);
        old?.close(4002, "Opened on another device");
        const active = () => sockets.get(hero) === socket;
        try {
          const release = releaseFor(accounts.db, hero, program, options.previous);
          socket.data.retired = release.program !== program;
          if (old?.data.game) {
            socket.data.game = old.data.game;
            if (old.data.visit) socket.data.visit = old.data.visit;
          } else {
            const member = await online.resume(socket, release.program, release.Visit);
            if (!active()) return;
            socket.data.game =
              member ??
              (await release.Game.open(
                accounts.db,
                release.program,
                hero,
                row.save,
                socket.data.language,
                active,
              ));
          }
          if (!active()) return;
          const background = socket.data.game.background();
          if (background && socket.send(socket.data.encoder.background(background), true) === 0)
            throw new Error("Dropped background");
        } catch (e) {
          if (!active()) return;
          detach(socket);
          console.error(e);
          socket.close(4003, "Could not resume this Hero");
        }
      },
      close: detach,
      message(socket, text) {
        const data = socket.data;
        if (sockets.get(data.hero) !== socket) return;
        const message = parseMessage(text);
        const now = Date.now();
        data.allowance = Math.min(120, data.allowance + (now - data.lastMessage) * 0.12) - 1;
        data.lastMessage = now;
        if (
          !message ||
          data.allowance < 0 ||
          (message.type === "input" && !data.controls.queue(message, data.skipping))
        ) {
          detach(socket);
          socket.close(1008, "Invalid game input");
        } else if (message.type === "listen") data.listen = true;
        else if (message.type === "skip") {
          const game = data.game;
          if (!game || data.skipping || data.visit || game.skippable !== message.stage) return;
          data.skipping = true;
          data.controls.release();
          const active = () => sockets.get(data.hero) === socket && data.game === game && !data.visit;
          void game
            .skip(message.stage, active)
            .then((committed) => {
              if (!active()) return;
              data.skipping = false;
              if (committed) {
                data.encoder.invalidateDrawing();
                data.listen = true;
              } else socket.send(JSON.stringify({ type: "notice", text: "Couldn’t skip this scene." }));
            })
            .catch((e: unknown) => {
              if (active()) online.stop([game], e);
            });
        } else if (message.type !== "input" && message.type !== "heartbeat") {
          try {
            online.receive(socket, message);
          } catch (e) {
            console.error(e);
            detach(socket);
            socket.close(4000, "Session unavailable");
          }
        }
      },
    },
  });
  let next = performance.now();
  let timer: ReturnType<typeof setTimeout>;
  let refresh = 0;
  function* otherWorlds(viewer: Socket) {
    for (const other of sockets.values()) {
      if (viewer === other || !other.data.game) continue;
      if (viewer.data.visit && viewer.data.visit === other.data.visit) continue;
      if (online.canSee(viewer, other)) yield other.data.game;
    }
  }

  // One durable sync per tick. The existing per-game and per-Visit transactions
  // become savepoints, so an individual stale write can still fail independently.
  const commitFrame = accounts.db.transaction((groups: Set<Visit>, ready: Set<Socket>, batch: Game[]) => {
    const firsts: MapFirst[] = [];
    // Every seat runs exactly once, even if its owner cannot receive pictures.
    for (const group of groups) {
      const games = [...group.seats.values()];
      batch.push(...games);
      try {
        const inputs = [];
        for (const [slot, game] of group.seats) {
          const s = sockets.get(game.hero);
          if (s?.data.game === game) inputs[slot] = s.data.controls.advance();
        }
        firsts.push(...group.advance(inputs));
      } catch (e) {
        if (!accounts.db.inTransaction) throw e;
        batch.length -= games.length;
        stopped += games.length;
        online.stop(games, e);
      }
    }
    // Count each connection's playable ticks. Slow peers joining and
    // leaving the ready set must never postpone someone else's exchange.
    for (const socket of ready) {
      const { game, controls, visit } = socket.data;
      if (!game || visit || sockets.get(game.hero) !== socket) continue;
      batch.push(game);
      try {
        const guests = socket.data.innTick++ % 60 === 0 ? online.guests(socket) : undefined;
        const news = game.advance(controls.advance(), guests);
        if (news) firsts.push(...news);
      } catch (e) {
        if (!accounts.db.inTransaction) throw e;
        batch.pop();
        stopped++;
        online.stop([game], e);
      }
    }
    return firsts;
  });

  function advance() {
    const now = Date.now();
    const groups = new Set<Visit>();
    const ready = new Set<Socket>();
    for (const socket of sockets.values()) {
      const data = socket.data;
      try {
        if (now - data.lastMessage > 15000 || (now >= refresh && !accounts.authenticate(data.token))) {
          detach(socket);
          socket.close(4000, "Connection expired");
          continue;
        }
      } catch (e) {
        console.error(e);
        detach(socket);
        socket.close(4000, "Session unavailable");
        continue;
      }
      if (!data.game || data.skipping) continue;
      if (data.visit) groups.add(data.visit);
      if (socket.getBufferedAmount() <= 65536) ready.add(socket);
      else data.listen = true;
    }
    if (!sockets.size) return;
    const batch: Game[] = [];
    let firsts: MapFirst[];
    try {
      firsts = commitFrame(groups, ready, batch);
    } catch (e) {
      // A failed outer commit invalidates all consoles that stepped, including
      // absent seats and any Visit that dissolved during this frame.
      stopped += batch.length;
      online.stop(batch, e);
      return;
    }
    // Only successful commits return news. Boot and replay never publish it.
    for (const first of firsts) {
      const event = announcement(tables, first);
      if (event) online.announce(first.hero, event);
    }
    // Take all pictures after movement so both sides see the same tick.
    const models = new FieldModels();
    const deltas: ModelDeltas = new Map();
    for (const socket of ready) {
      const data = socket.data;
      const { game, controls } = data;
      if (!game || sockets.get(data.hero) !== socket) continue;
      try {
        const sound = game.console.sound;
        const shown = shownBy(game.console, game.frame, data.encoder.local ? art : undefined, models);
        const stage = !data.visit && game.skippable;
        if (stage) shown.scene.skip = stage;
        const ghosts = data.online
          ? models.visible(game.console, otherWorlds(socket), data.encoder.compact ? art : undefined)
          : [];
        if (ghosts.length) shown.scene.ghosts = ghosts.map((g) => g.hero);
        const packet = data.encoder.encode(
          shown,
          data.listen ? [{ type: "state", state: sound.state.driver }] : sound.messages,
          controls.number,
          ghosts,
          deltas,
        );
        data.listen = false;
        if (socket.send(packet, true) === 0) throw new Error("Dropped frame");
      } catch (e) {
        stopped++;
        online.stop([game], e);
      }
    }
    for (const s of sockets.values()) if (s.data.visit?.seats.size === 0) delete s.data.visit;
    if (now >= refresh) {
      refresh = now + 250;
      online.refresh();
    }
  }
  function tick() {
    try {
      advance();
      ticks++;
      lastTick = performance.now();
      if (options.metrics && lastTick - lastReport >= 30000) {
        const path = accounts.db.filename;
        const size = (name: string) => statSync(name, { throwIfNoEntry: false })?.size ?? 0;
        console.log(
          JSON.stringify({
            online: sockets.size,
            ticksPerSecond: Math.round((ticks * 10000) / (lastTick - lastReport)) / 10,
            rss: process.memoryUsage.rss(),
            database: size(path),
            wal: size(`${path}-wal`),
            missingArt,
            stopped,
          }),
        );
        lastReport = lastTick;
        ticks = missingArt = stopped = 0;
      }
    } catch (e) {
      console.error(e);
    }
    next = Math.max(next + FRAME_MS, performance.now() - 100);
    timer = setTimeout(tick, Math.max(0, next - performance.now()));
  }
  tick();
  return {
    url: server.url,
    async stop() {
      clearTimeout(timer);
      await server.stop(true);
    },
  };
}

if (import.meta.main) {
  const env = process.env;
  mkdirSync("local", { recursive: true, mode: 0o700 });
  if (env.DQIX_ORIGIN && !env.DQIX_DB) throw new Error("Set DQIX_DB to a dedicated external database");
  const login = await identityProvider(env);
  const accounts = new Accounts(
    openDatabase(env.DQIX_DB ?? "local/preview.sqlite", login ? "external" : "live"),
  );
  const program = loadProgram(env.DQIX_ROM ?? "rom/dqix.nds");
  const server = start(program, accounts, {
    previous: await previousReleases(env.DQIX_ROM ?? "rom/dqix.nds"),
    port: Number(env.PORT ?? 8080),
    seats: Number(env.DQIX_SEATS ?? 8),
    metrics: env.DQIX_METRICS === "1",
    site: env.DQIX_SITE ?? "client/dist",
    ...(env.DQIX_DICTIONARIES && { dictionaries: env.DQIX_DICTIONARIES }),
    ...(env.DQIX_ILLUSTRATION && { illustration: env.DQIX_ILLUSTRATION }),
    ...(login && { origin: login.origin, login }),
  });
  console.log(server.url.href);
}
