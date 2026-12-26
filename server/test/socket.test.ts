import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Reader } from "@dqix/wire/bytes";
import { DISPLAY_VERSION } from "@dqix/wire/messages";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { loadProgram } from "../src/console.ts";
import { start } from "../src/main.ts";

const { DQIX_ROM = "", DQIX_BASE_SAVE = "" } = process.env;
test.skipIf(!DQIX_ROM || !DQIX_BASE_SAVE)(
  "authenticated sockets preserve taps, resume and reject stale writers",
  async () => {
    const program = loadProgram(DQIX_ROM);
    const db = openDatabase(":memory:");
    const accounts = new Accounts(db);
    const a = accounts.provision(readFileSync(DQIX_BASE_SAVE));
    const other = accounts.provision();
    const hero = accounts.list(a.id)[0]?.id;
    const site = mkdtempSync(join(tmpdir(), "preview-"));
    mkdirSync(join(site, "assets"));
    const server = start(program, accounts, { port: 0, site, seats: 4 });
    try {
      const origin = server.url.origin;
      const url = `${origin.replace("http", "ws")}/game?hero=${hero}&display=${DISPLAY_VERSION}`;
      const login = await fetch(`${origin}/api/session`, {
        method: "POST",
        body: a.code,
        headers: { origin },
      });
      expect(login.status).toBe(204);
      const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
      expect((await fetch(`${origin}/api/heroes`)).status).toBe(401);
      expect(
        (
          await fetch(`${origin}/api/heroes`, {
            method: "POST",
            headers: { cookie, origin: "https://other.invalid" },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await fetch(`${origin}/api/heroes/${hero}/save`, {
            headers: { cookie: `session=${accounts.signIn(other.code)}` },
          })
        ).status,
      ).toBe(404);
      function connect() {
        const socket = new WebSocket(url, { headers: { origin, cookie } });
        socket.binaryType = "arraybuffer";
        const frames: { frame: number; number: number }[] = [];
        const closed = new Promise<number>((resolve) => {
          socket.onclose = (e) => resolve(e.code);
        });
        const ready = new Promise<void>((resolve, reject) => {
          socket.onerror = () => reject(new Error("socket error"));
          socket.onmessage = ({ data }) => {
            const r = new Reader(new Uint8Array(data));
            frames.push({ frame: r.number(), number: r.number() });
            resolve();
          };
        });
        return { socket, frames, closed, ready };
      }
      const one = connect();
      await one.ready;
      one.socket.send(JSON.stringify({ type: "input", number: 1, buttons: 1 }));
      one.socket.send(JSON.stringify({ type: "input", number: 2, buttons: 0 }));
      for (let i = 0; i < 100 && one.frames.at(-1)?.number !== 2; i++) await Bun.sleep(10);
      expect(one.frames.some((f) => f.number === 1)).toBe(true);
      expect(one.frames.at(-1)?.number).toBe(2);
      const two = connect();
      await two.ready;
      expect(await one.closed).toBe(4002);
      expect(two.frames[0]?.frame).toBeGreaterThan(one.frames.at(-1)?.frame ?? 0);
      two.socket.close();
      await two.closed;
      const current = () =>
        db.query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?").get(hero ?? "")
          ?.frame ?? 0;
      const paused = current();
      await Bun.sleep(80);
      expect(current()).toBe(paused);
      const three = connect();
      await three.ready;
      expect(three.frames[0]).toEqual({ frame: paused + 1, number: 0 });
      three.socket.send("{");
      expect(await three.closed).toBe(1008);
      const held = current();
      // The refresh instruction must reach an old tab even when all seats
      // are occupied. An HTTP refusal looks like a retryable network loss.
      const active = Array.from({ length: 4 }, () => {
        const account = accounts.provision(readFileSync(DQIX_BASE_SAVE));
        const peer = new URL(url);
        peer.searchParams.set("hero", accounts.list(account.id)[0]?.id ?? "");
        const socket = new WebSocket(peer, {
          headers: { origin, cookie: `session=${accounts.signIn(account.code)}` },
        });
        return new Promise<WebSocket>((resolve, reject) => {
          socket.onmessage = () => resolve(socket);
          socket.onclose = () => reject(new Error("Could not fill all seats"));
        });
      });
      const peers = await Promise.all(active);
      for (const query of ["", "&poses=1", "&display=3", "&display=3&poses=1"]) {
        const outdated = new WebSocket(url.split("&display=")[0] + query, { headers: { origin, cookie } });
        const end = await new Promise<CloseEvent>((resolve) => {
          outdated.onclose = resolve;
        });
        expect(end.code).toBe(4003);
        expect(end.reason).toContain("Refresh");
      }
      expect(current()).toBe(held);
      for (const peer of peers) peer.close();
    } finally {
      await server.stop();
      db.close();
      rmSync(site, { recursive: true });
    }
  },
  20000,
);
