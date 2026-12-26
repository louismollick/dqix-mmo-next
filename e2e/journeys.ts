import { afterEach, beforeEach, expect, test } from "bun:test";
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser } from "playwright-core";
import { clientEntry } from "../server/src/main.ts";
import { complete, hasQuickSave, SLOT, summarize } from "../server/src/save.ts";
import { DQIX_PARTY_SAVES, DQIX_ROM, E2E_BROWSER, launch, Player, Preview } from "./harness.ts";
import { chat, meet, visit } from "./social.ts";

if (!DQIX_ROM || !DQIX_PARTY_SAVES) throw new Error("Set DQIX_ROM and DQIX_PARTY_SAVES");
let server: Preview;
let browser: Browser;
beforeEach(async () => {
  server = new Preview();
  await server.start();
  browser = await launch();
});
afterEach(async () => {
  try {
    await browser?.close();
  } finally {
    await server.stop();
  }
});

test("select a local ROM, sign in and create a named Hero", async () => {
  const account = server.account();
  const p = await Player.open(browser, "create");
  const { page } = p;
  await p.signIn(server.url, account.code);
  await page.getByRole("button", { name: "New Hero" }).click();
  // Wait through the introduction before accepting the seven appearance choices.
  await p.until(
    "character creation",
    async () => !!server.db.query("SELECT 1 FROM games WHERE frame >= 400").get(),
    30,
  );
  for (let i = 0; i < 7; i++) await p.press("a", 930);
  // r, u, n, e, OK on the game's own keyboard at 1280 by 720.
  for (const [x, y] of [
    [880, 340],
    [995, 340],
    [995, 417],
    [840, 340],
    [1178, 475],
  ] as const) {
    await page.mouse.click(x, y, { delay: 100 });
    await page.waitForTimeout(600);
  }
  await p.shot("name");
  await p.press("a");
  await p.until("named Hero", async () => !!server.accounts.list(account.id)[0]?.summary, 45);
  await page.getByRole("button", { name: "Heroes", exact: true }).click();
  await page.getByRole("button", { name: /rune.*Lv 1\b/ }).waitFor();
  expect(server.accounts.list(account.id)).toHaveLength(1);
  expect(p.errors).toEqual([]);
});

test("walk, open and close the menu, fight and return to the field", async () => {
  const p = await Player.open(browser, "solo");
  await p.signIn(server.url, server.account("f0").code);
  await p.play();
  await p.page.waitForTimeout(900);
  const start = await p.place();
  await p.hold(600, "left");
  await p.until("movement", async () => (await p.place()) !== start, 5);
  await p.shot("walk");
  await p.press("x");
  await p.page.locator("[data-touch-layout=menu]").waitFor();
  await p.shot("menu");
  await p.press("b");
  await p.page.locator("[data-touch-layout=field]").waitFor();
  await p.findBattle();
  await p.confirmUntil(() => p.vitals().locator(".pc.on").isVisible(), 30);
  await p.shot("commands");
  await p.confirmUntil(() => p.inField(), 90);
  await p.shot("return");
  expect(p.errors).toEqual([]);
});

test("save, reconnect and recover an open menu after a server crash", async () => {
  const p = await Player.open(browser, "recover");
  const { page } = p;
  const { id, code } = server.account("t0");
  const hero = server.accounts.list(id)[0]?.id;
  if (!hero) throw new Error("Missing Hero");
  const save = () => server.accounts.hero(id, hero)?.save;
  const initial = save();
  if (!initial) throw new Error("Missing initial save");
  await p.signIn(server.url, code);
  await p.play();
  await page.waitForTimeout(1400);
  const start = await p.place();
  await p.hold(500, "left");
  await p.until(
    "automatic Quick Save",
    async () => !!server.db.query("SELECT 1 FROM portable WHERE hero=?").get(hero),
    100,
  );
  const spot = await p.place();
  expect(spot !== start).toBe(true);
  const saved = save();
  if (!saved) throw new Error("Missing Quick Save");
  expect(hasQuickSave(saved) && complete(saved)).toBe(true);
  expect(summarize(saved)).toEqual(summarize(initial));
  expect(Buffer.from(saved.subarray(0, SLOT)).equals(initial.subarray(0, SLOT))).toBe(true);
  expect(Buffer.from(saved).equals(initial)).toBe(false);

  // The download can only resume in a field. The online checkpoint must reopen the menu.
  await p.press("x");
  const menu = page.locator("[data-touch-layout=menu]");
  await menu.waitFor();
  await page.reload();
  const pick = page.locator("input[type=file]");
  await menu.or(pick).waitFor({ state: "attached" });
  if (await pick.count()) await pick.setInputFiles(DQIX_ROM);
  await menu.waitFor();
  await p.shot("reload");
  await server.crash();
  const offline = page.getByText("Reconnecting…");
  await offline.waitFor();
  await server.start();
  await offline.waitFor({ state: "hidden" });
  await menu.waitFor();
  await p.shot("restart");
  await p.press("b");
  await p.until(
    "control after restart",
    async () => (await p.layout()) === "field" && (await p.inField()),
    15,
  );
  expect((await p.place()) === spot).toBe(true);
  await page.getByRole("button", { name: "Heroes", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = readFileSync(await (await download).path());
  expect(file.equals(saved)).toBe(true);
  // A separate account has no online snapshot. It must reach the same spot from the file alone.
  const copy = await Player.open(browser, "download");
  await copy.signIn(server.url, server.accounts.provision(file).code);
  await copy.play();
  await copy.until("saved position", async () => (await copy.place()) === spot, 10);
  expect(copy.errors).toEqual([]);
  expect(p.errors).toEqual([]);
});

test("a new client build reloads an open tab once and resumes the same Hero", async () => {
  const p = await Player.open(browser, "new-build");
  const { page } = p;
  await p.signIn(server.url, server.account("f0").code);
  await p.play();
  const spot = await p.place();
  const hero = page.url();
  // Private WebKit pages can lose their local ROM on reload. The account and
  // selected Hero must survive a new file pick without another sign-in.
  async function restoreRom() {
    if (E2E_BROWSER !== "webkit") return;
    const file = page.locator("input[type=file]");
    await file.or(page.locator(".game")).first().waitFor({ state: "attached" });
    if (await file.count()) await file.setInputFiles(DQIX_ROM);
  }
  const site = join(server.dir, "next");
  cpSync(join(import.meta.dirname, "../client/dist"), site, { recursive: true });
  const index = join(site, "index.html");
  const html = readFileSync(index, "utf8");
  const old = clientEntry(html);
  if (!old) throw Error("Missing built entry");
  const next = "/assets/index-next.js";
  cpSync(join(site, old), join(site, next));
  writeFileSync(index, html.replace(old, next));
  let loads = 0;
  page.on("load", () => loads++);
  await server.crash();
  await page.getByText("Reconnecting…").waitFor();
  await server.start(site);
  expect((await fetch(server.url)).headers.get("cache-control")).toBe("no-cache");
  await page.locator(`script[src="${next}"]`).waitFor({ state: "attached" });
  await restoreRom();
  await p.until("field after update", () => p.inField(), 20);
  expect(page.url()).toBe(hero);
  expect((await p.place()) === spot).toBe(true);
  await p.until(
    "menu after update",
    async () => (await p.layout()) === "menu",
    15,
    () => p.press("x"),
  );
  expect(loads).toBe(1);
  // A stale cache serves the old entry again on a manual refresh.
  await page.route(hero, (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.reload();
  await restoreRom();
  await page.getByText("The game has changed. Refresh the page to continue.").waitFor();
  expect(loads).toBe(2);
  expect(p.errors).toEqual([]);
});

// This runs in the game worker. Inject the bad packet before its next outgoing message.
function breakPicture() {
  const original = WebSocket.prototype.send;
  WebSocket.prototype.send = function () {
    WebSocket.prototype.send = original;
    this.dispatchEvent(new MessageEvent("message", { data: new ArrayBuffer(0) }));
  };
}

test.skipIf(E2E_BROWSER !== "chromium")("two broken first pictures stop automatic retries", async () => {
  const p = await Player.open(browser, "unreadable");
  await p.signIn(server.url, server.account("f0").code);
  const sockets = gameSockets(p);
  p.page.on("worker", (worker) => worker.evaluate(breakPicture));
  await p.page.getByRole("button", { name: "Play", exact: true }).click();
  await p.page.getByText("Couldn’t read the game picture. Refresh the page to retry.").waitFor();
  expect(sockets).toHaveLength(2);
  expect(p.errors).toEqual([]);
});

function gameSockets(player: Player) {
  const connections: string[] = [];
  player.page.on("websocket", (socket) => {
    const url = new URL(socket.url());
    if (url.pathname === "/game") connections.push(socket.url());
  });
  return connections;
}

for (const [label, journey] of [
  ["see another Hero and exchange chat messages", chat],
  ["join a Visit, fight together and leave", visit],
] as const)
  test(label, async () => {
    const a = await Player.open(browser, `${journey.name}-host`);
    const b = await Player.open(browser, `${journey.name}-guest`);
    // Chromium reports sockets opened inside the dedicated game worker.
    const sockets = journey === chat && E2E_BROWSER === "chromium" ? [a, b].map(gameSockets) : [];
    await journey(server, a, b);
    for (const connections of sockets) expect(connections).toHaveLength(1);
    expect([...a.errors, ...b.errors]).toEqual([]);
  });

test.skipIf(E2E_BROWSER !== "chromium")(
  "a broken display packet reconnects only the affected player with a full picture",
  async () => {
    const p = await Player.open(browser, "reconnect");
    const other = await Player.open(browser, "reconnect-peer", {
      hasTouch: true,
      isMobile: true,
      viewport: { width: 844, height: 390 },
    });
    const connections = gameSockets(p);
    const peerConnections = gameSockets(other);
    const { guestCard, hostCard } = await meet(server, p, other);
    const together = async () => (await guestCard.isVisible()) && (await hostCard.isVisible());
    await Promise.all(
      [p, other].map((player) =>
        player.page.waitForFunction(() =>
          Object.keys(localStorage).some(
            (key) => key.startsWith("portrait:") && localStorage.getItem(key)?.startsWith("data:image/jpeg"),
          ),
        ),
      ),
    );
    await p.hold(360, "r");
    const worker = p.page.workers().find((w) => w.url().includes("/assets/worker-"));
    if (!worker) throw new Error("Missing game worker");
    await worker.evaluate(breakPicture);
    await p.until(
      "fresh picture",
      async () => connections.length > 1 && (await p.inField()) && (await together()),
      20,
    );
    await p.until(
      "menu after reconnect",
      async () => (await p.layout()) === "menu",
      10,
      () => p.press("x"),
    );
    await p.press("b");
    await p.until("both nameplates after return", together, 15);
    expect(connections).toHaveLength(2);
    expect(peerConnections).toHaveLength(1);
    expect([...p.errors, ...other.errors]).toEqual([]);
  },
);

test("use phone controls and rotate with a menu open", async () => {
  const p = await Player.open(browser, "mobile", {
    hasTouch: true,
    isMobile: true,
    viewport: { width: 844, height: 390 },
  });
  const { page } = p;
  await p.signIn(server.url, server.account("f0").code);
  await page.getByRole("button", { name: "Play", exact: true }).tap();
  const tap = (key: string) => page.locator(`[data-button=${key}]`).tap();
  await p.until(
    "field",
    () => p.inField(),
    45,
    async () => {
      await tap("a");
      await page.waitForTimeout(400);
    },
  );
  await page.waitForTimeout(1200);
  const start = await p.place();
  // The stick handles pointer capture. Playwright's touchscreen only supports taps.
  await page.mouse.move(105, 300);
  await page.mouse.down();
  await page.mouse.move(55, 300, { steps: 5 });
  await page.waitForTimeout(700);
  await page.mouse.up();
  await p.until("movement from the stick", async () => (await p.place()) !== start, 5);
  await p.shot("field");
  await tap("x");
  await page.locator("[data-touch-layout=menu]").waitFor();
  await page.waitForTimeout(350); // Let the menu finish opening before inspecting its layout.
  // Keep the chat bubble beside the map, clear of the right-hand menu column.
  const chatButton = await page.getByRole("button", { name: "Chat", exact: true }).boundingBox();
  const map = await p.map().boundingBox();
  if (!map || !chatButton) throw new Error("Missing chat or minimap");
  const gap = map.x - chatButton.x - chatButton.width;
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(16);
  await p.shot("menu");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => document.querySelector(".game")?.clientWidth === 844);
  await p.shot("portrait");
  for (const key of ["a", "b", "x", "y", "l", "r"]) {
    const button = page.locator(`[data-button=${key}]`);
    await button.tap({ trial: true });
    expect(
      await button.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
      }),
    ).toBe(true);
  }

  // Offline mode can leave a worker socket alive. Close it on the next heartbeat
  // with the server's retryable code and fail the first reconnect probe.
  const spot = await p.place();
  const offline = page.getByText("Reconnecting…");
  const worker = page.workers().find((w) => w.url().includes("/assets/worker-"));
  if (!worker) throw new Error("Missing game worker");
  const probe = `${server.url}/api/heroes`;
  await page.route(probe, (route) => route.abort("internetdisconnected"), { times: 1 });
  const failed = page.waitForEvent("requestfailed", (request) => request.url() === probe);
  await worker.evaluate(() => {
    WebSocket.prototype.send = function () {
      this.close(4000);
    };
  });
  await failed;
  const restored = performance.now();
  expect(await offline.isVisible()).toBe(true);
  // The minimap unmounts while disconnected. Wait for the first new menu layout.
  await page.waitForFunction(() => document.querySelector(".game[data-touch-layout=menu] .minimap"));
  const menuMs = performance.now() - restored;
  await tap("b");
  await page.waitForFunction(() => document.querySelector(".game[data-touch-layout=field]"));
  await p.until("field after rotation", () => p.inField(), 10);
  const fieldMs = performance.now() - restored;
  expect((await p.place()) === spot).toBe(true);
  console.log(
    JSON.stringify({ mobileReconnect: { menuMs: Math.round(menuMs), fieldMs: Math.round(fieldMs) } }),
  );
  expect(p.errors).toEqual([]);
});
