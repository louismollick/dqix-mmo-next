// DQIX_TEST_RELEASE must include the retiring client/dist. Run after building the new client.
// bun test --timeout 180000 ./e2e/upgrade.ts
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Accounts, openDatabase } from "../server/src/accounts.ts";
import { BUTTONS, loadProgram } from "../server/src/console.ts";
import { start } from "../server/src/main.ts";
import { previousReleases, type Release } from "../server/src/releases.ts";
import { upgrade } from "../server/tools/upgrade.ts";
import { DQIX_PARTY_SAVES, DQIX_ROM, E2E_BROWSER, launch, Player } from "./harness.ts";

const { DQIX_TEST_RELEASE } = process.env;
if (!DQIX_TEST_RELEASE || !DQIX_ROM || !DQIX_PARTY_SAVES)
  throw new Error("Set DQIX_TEST_RELEASE, DQIX_ROM and DQIX_PARTY_SAVES");
const root = resolve(DQIX_TEST_RELEASE);

async function seed(accounts: Accounts, old: Release, fixture: string) {
  const save = readFileSync(join(DQIX_PARTY_SAVES, `${fixture}.sav`));
  const { id, code } = accounts.provision(save);
  const hero = accounts.list(id)[0]?.id;
  if (!hero) throw new Error("Missing Hero");
  const game = await old.Game.open(accounts.db, old.program, hero, save);
  for (let i = 0; i < 2000 && !game.console.game.party_ready(0); i++)
    game.advance({ buttons: i % 60 < 4 ? BUTTONS.a : 0 });
  expect(game.console.game.party_ready(0)).toBe(1);
  const name = game.profile?.name;
  if (!name) throw new Error("Missing name");
  return { code, hero, game, name };
}

const button = (p: Player, name: string) => p.page.getByRole("button", { name, exact: true });
type Scene = "equip" | "field" | "pair" | "alone" | "visit";

// Sample the scene above the Equip pages or both Heroes in the field, clear of the HUD.
// WebKit's first capture may omit the worker surface.
async function view(p: Player, label: Scene) {
  await p.shot(label);
  const pages = label === "equip";
  if (E2E_BROWSER === "webkit") await p.page.screenshot();
  const png = await p.page.screenshot({
    clip: { x: 320, y: pages ? 32 : 280, width: 640, height: pages ? 80 : 160 },
  });
  return p.page.evaluate(
    async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = 20;
      canvas.height = 40;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Missing canvas");
      // 24 solo movement ticks and 38 Visit movement ticks put the other
      // player about 224 CSS pixels to the left or right at 1280x720.
      const sample = (x: number) => {
        ctx.drawImage(img, x - 40, 0, 80, img.height, 0, 0, 20, 40);
        return Array.from(ctx.getImageData(0, 0, 20, 40).data);
      };
      return { left: sample(96), center: sample(320), right: sample(544) };
    },
    `data:image/png;base64,${png.toString("base64")}`,
  );
}

// Mean RGB error per patch. Tolerate idle animation without letting the
// unchanged scenery dilute a missing Hero.
function difference(a: number[], b: number[]) {
  return a.reduce((sum, c, i) => sum + Math.abs(c - (b[i] ?? 0)), 0) / (20 * 40 * 3);
}
type View = Awaited<ReturnType<typeof view>>;
async function compare(p: Player, label: Scene, before: View) {
  const actual = await view(p, label);
  for (const key of ["left", "center", "right"] as const) {
    const diff = difference(actual[key], before[key]);
    expect(diff, `${p.name} ${label} ${key}`).toBeLessThan(label === "equip" ? 4 : 14);
  }
}

async function equip(p: Player) {
  await p.press("x", 700);
  expect(await p.layout()).toBe("menu");
  await p.press("down");
  await p.press("a");
  await pages(p);
  return view(p, "equip");
}

async function pages(p: Player) {
  await p.page.locator("[data-touch-layout=pages]").waitFor();
  await p.page.waitForTimeout(600); // Finish fading in.
}

async function back(p: Player) {
  await p.press("b");
  await p.until("field after Equip", async () => (await p.layout()) === "field" && (await p.inField()), 15);
  await p.page.waitForTimeout(600);
}

test("current browsers resume a retained menu, a migrated neighbor and a retained Visit", async () => {
  const previous = await previousReleases(DQIX_ROM, root);
  const old = [...previous.values()][0];
  if (!old) throw new Error("Missing prior release");
  const next = loadProgram(DQIX_ROM);
  expect(next.version).not.toBe(old.program.version);
  const prior: typeof import("../server/src/main.ts") = await import(join(root, "server/src/main.ts"));
  const legacy: typeof import("../server/src/accounts.ts") = await import(
    join(root, "server/src/accounts.ts")
  );
  const browser = await launch();
  const dir = mkdtempSync(join(tmpdir(), "upgrade-browser-"));
  const source = join(dir, "play.sqlite");
  let db = legacy.openDatabase(source);
  let server: ReturnType<typeof start> | undefined;
  async function connect(account: { code: string }, label: string) {
    if (!server) throw new Error("Server stopped");
    const p = await Player.open(browser, label);
    await p.signIn(server.url.origin, account.code);
    await button(p, "Play").click();
    return p;
  }
  async function close(...players: Player[]) {
    for (const p of players) {
      await p.page.context().close();
      expect(p.errors).toEqual([]);
    }
  }
  try {
    const accounts = new legacy.Accounts(db);
    const menu = await seed(accounts, old, "f0");
    const peer = await seed(accounts, old, "f1");
    const town = await seed(accounts, old, "t0");
    const host = await seed(accounts, old, "f0");
    const guest = await seed(accounts, old, "1");
    for (let i = 0; i < 120; i++) menu.game.advance({ buttons: i >= 30 && i < 54 ? BUTTONS.left : 0 });
    const visit = old.Visit.start(host.game, guest.game);
    for (let i = 0; i < 540; i++)
      visit.advance([{ buttons: 0 }, { buttons: i >= 400 && i < 438 ? BUTTONS.left : 0 }]);
    server = prior.start(old.program, accounts, { port: 0, site: join(root, "client/dist") });
    const gate = await connect(town, "old-town");
    await gate.until("town", () => gate.inField(), 15);
    const townField = await view(gate, "field");
    const townBackground = await equip(gate);
    await close(gate);

    const q = await connect(peer, "old-peer");
    await q.until("field", () => q.inField(), 15);
    const peerAlone = await view(q, "alone");
    const p = await connect(menu, "old");
    const cardFor = (player: Player, name: string) => button(player, `Hero card for ${name}`);
    await cardFor(p, peer.name).waitFor();
    await cardFor(q, menu.name).waitFor();
    const together = await view(p, "pair");
    const peerTogether = await view(q, "pair");
    await close(q);
    await cardFor(p, peer.name).waitFor({ state: "detached" });
    const place = await p.place();
    const alone = await view(p, "alone");
    // Make sure each reference really distinguishes a player from empty scenery.
    expect(difference(alone.right, together.right)).toBeGreaterThan(20);
    expect(difference(peerAlone.left, peerTogether.left)).toBeGreaterThan(20);
    const background = await equip(p);
    await close(p);

    const h = await connect(host, "old-host");
    const g = await connect(guest, "old-guest");
    await button(h, "End visit").waitFor();
    await button(g, "Leave visit").waitFor();
    const hostView = await view(h, "visit");
    const guestView = await view(g, "visit");
    await close(g, h);
    await server.stop();
    server = undefined;
    const saved = (hero: string) => !!db.query("SELECT 1 FROM backgrounds WHERE hero=?").get(hero);
    expect(saved(town.hero)).toBe(true);
    // Early releases only saved the background in town. Their overworld
    // menus must still resume even when there is no picture to restore.
    const hasBackground = saved(menu.hero);
    db.close();

    const staged = await upgrade("prepare", next, source, join(dir, "stage"), previous);
    const done = await upgrade("finish", next, staged.path, join(dir, "ready"), previous);
    for (const step of [staged, done]) expect([step.count, step.deferred]).toEqual([1, 4]);
    db = openDatabase(done.path);
    const version = (hero: string) =>
      db.query<{ version: string }, [string]>("SELECT version FROM games WHERE hero=?").get(hero)?.version;
    expect(version(peer.hero)).toBeUndefined();
    for (const a of [town, menu, host, guest]) expect(version(a.hero)).toBe(old.program.version);
    expect(saved(menu.hero)).toBe(hasBackground);
    server = start(next, new Accounts(db), {
      port: 0,
      site: join(import.meta.dir, "../client/dist"),
      previous,
    });
    const restored = await connect(town, "town");
    await pages(restored);
    await compare(restored, "equip", townBackground);
    await back(restored);
    await compare(restored, "field", townField);
    await close(restored);

    const a = await connect(menu, "retained");
    await pages(a);
    if (hasBackground) await compare(a, "equip", background);
    await back(a);
    expect((await a.place()) === place).toBe(true);
    await compare(a, "field", alone);
    const b = await connect(peer, "migrated");
    await b.confirmUntil(() => b.inField(), 60);
    const card = cardFor(a, peer.name);
    const other = cardFor(b, menu.name);
    await card.waitFor();
    await other.waitFor();
    expect(version(peer.hero)).toBe(next.version);
    await compare(a, "pair", together);
    await compare(b, "pair", peerTogether);
    await card.click();
    for (const action of ["Safety", "Block", "Block account"]) await button(a, action).click();
    for (const plate of [card, other]) await plate.waitFor({ state: "detached" });
    await close(a, b);
    const x = await connect(menu, "blocked");
    const y = await connect(peer, "blocked-peer");
    for (const player of [x, y]) await player.until("field", () => player.inField(), 15);
    await x.page.waitForTimeout(800);
    for (const player of [x, y])
      expect(await player.page.getByRole("button", { name: /^Hero card for / }).count()).toBe(0);
    await compare(x, "alone", alone);
    await compare(y, "alone", peerAlone);
    // The migrated Hero records new overworld menus with the current build.
    const fresh = await equip(y);
    await close(x, y);
    const resumed = await connect(peer, "current");
    await pages(resumed);
    await compare(resumed, "equip", fresh);
    await back(resumed);
    expect(saved(peer.hero)).toBe(false);
    await close(resumed);

    const frames = db.query<{ frame: number }, [string]>("SELECT frame FROM games WHERE hero=?");
    const since = (hero: string) => frames.get(hero)?.frame ?? 0;
    const startHost = since(host.hero);
    const startGuest = since(guest.hero);
    const leader = await connect(host, "host");
    await button(leader, "End visit").waitFor();
    await leader.vitals().getByText(guest.name, { exact: true }).waitFor();
    await compare(leader, "visit", hostView);
    const elapsed = since(host.hero) - startHost;
    expect(elapsed).toBeGreaterThan(0);
    expect(since(guest.hero) - startGuest).toBe(elapsed);
    const member = await connect(guest, "guest");
    await button(member, "Leave visit").waitFor();
    await member.vitals().getByText(host.name, { exact: true }).waitFor();
    await compare(member, "visit", guestView);
    await close(leader, member);
  } finally {
    await browser.close();
    await server?.stop();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
