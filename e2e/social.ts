import type { Player, Preview } from "./harness.ts";

async function enter(s: Preview, p: Player, save: string) {
  await p.signIn(s.url, s.account(save).code);
  await p.play();
  const name = await p.vitals().getByRole("button").textContent();
  if (!name) throw new Error(`${p.name}: no Hero name`);
  return name;
}

export async function meet(s: Preview, a: Player, b: Player) {
  const [host, guest] = await Promise.all([enter(s, a, "f0"), enter(s, b, "f1")]);
  const guestCard = a.page.getByRole("button", { name: `Hero card for ${guest}` });
  const hostCard = b.page.getByRole("button", { name: `Hero card for ${host}` });
  // The minimap can appear during the last line of dialogue. Nameplates require field control.
  await a.until(
    "the other Hero on both screens",
    async () => (await guestCard.isVisible()) && (await hostCard.isVisible()),
    30,
    () => Promise.all([a.press("a"), b.press("a")]),
  );
  return { host, guest, guestCard, hostCard };
}

export async function chat(s: Preview, a: Player, b: Player) {
  const { host, guest } = await meet(s, a, b);
  const map = a.page.getByRole("textbox", { name: "Map chat" });
  await map.fill("Anyone here?");
  await map.press("Enter");
  const message = b.page.getByRole("listitem").filter({ hasText: "Anyone here?" });
  await message.getByRole("button", { name: host, exact: true }).click();

  const whisper = b.page.getByRole("textbox", { name: "Whisper" });
  await whisper.fill("Over here!");
  await whisper.press("Enter");
  const reply = a.page.getByRole("listitem").filter({ hasText: "Over here!" });
  await reply.getByRole("button", { name: `from ${guest}`, exact: true }).waitFor();
  await a.shot("whisper");
}

async function fight(p: Player) {
  // The sword marks the row choosing a command. Only the local Hero's name is a button.
  // Watch throughout each key press. Sampling only between presses can
  // miss a short turn and leave the test waiting on the field after victory.
  const outcome = p.page.waitForFunction(
    () => {
      if (document.querySelector(".hud-tl .pc.on button")?.checkVisibility({ visibilityProperty: true }))
        return "command";
      if (document.querySelector('[aria-label="Minimap"]')) return "field";
      return false;
    },
    undefined,
    { polling: "raf", timeout: 60_000 },
  );
  while (!(await Promise.race([outcome, p.page.waitForTimeout(350)]))) await p.hold(80, "a");
  if ((await (await outcome).jsonValue()) === "field") return false;
  await p.shot("command");
  await p.press("a");
  await p.confirmUntil(() => p.inField(), 90);
  return true;
}

export async function visit(s: Preview, a: Player, b: Player) {
  const { host, guest, guestCard } = await meet(s, a, b);
  await guestCard.click();
  await a.page.getByRole("button", { name: "Invite" }).click();
  await b.page.getByRole("button", { name: "Accept" }).click();
  const leave = b.page.getByRole("button", { name: "Leave visit" });
  await a.page.getByRole("button", { name: "End visit" }).waitFor();
  await leave.waitFor();
  const onHost = a.vitals().getByText(guest, { exact: true });
  const onGuest = b.vitals().getByText(host, { exact: true });
  await onHost.waitFor();
  await onGuest.waitFor();

  // An encounter can end before both players choose. Require both commands
  // in the same battle, never one turn from each of two different battles.
  for (let encounter = 1; ; encounter++) {
    await a.findBattle(b);
    const turns = await Promise.all([fight(a), fight(b)]);
    if (turns.every(Boolean)) break;
    if (encounter === 3) throw Error("No shared battle with a command for each Hero");
  }

  await leave.click();
  await a.page.getByLabel("Map chat").waitFor();
  await b.page.getByLabel("Map chat").waitFor();
  await onHost.waitFor({ state: "detached" });
  await onGuest.waitFor({ state: "detached" });
}
