/**
 * The client's own thread: it has the player's ROM and the connection, and
 * draws. The page only hands over its canvas and says what is pressed.
 */
import { Rom } from "@dqix/rom/rom";
import { type Tables, treasureTables } from "@dqix/rom/treasure";
import { feed } from "@dqix/sound/feed";
import { ArtReader } from "@dqix/wire/art";
import type { ClientMessage, Opening } from "@dqix/wire/messages";
import type { SocialAction, SocialEvent } from "@dqix/wire/social";
import { Decoder, type Update } from "@dqix/wire/stream";
import type { PartyVitals } from "@dqix/wire/vitals";
import { type Dictionary, loadLanguage } from "../language";
import type { GameFont } from "../render/fonts.ts";
import type { Rect } from "../render/layout.ts";
import type { MapImage } from "../render/minimap.ts";
import { portrait } from "../render/portrait.ts";
import { Renderer } from "../render/renderer.ts";
import { loadFonts } from "../render/typefaces.ts";
import { Clock, DrawRate } from "./draw-rate.ts";
import { FieldMenu, panelTap } from "./menu.ts";
import { treasureLine } from "./treasure.ts";
import { FieldTurn } from "./turn.ts";

// (TypeScript only knows it for pages without a DOM)
declare class FileReaderSync {
  readAsArrayBuffer(blob: Blob): ArrayBuffer;
  readAsDataURL(blob: Blob): string;
}
declare const self: { fonts: FontFaceSet };

export type FromPage =
  | {
      type: "start";
      rom: Blob;
      canvas: OffscreenCanvas;
      address: string;
      translation: string | null;
      sound: MessagePort;
      isPhone: boolean;
    }
  | { type: "display"; classic: boolean; touch: boolean; saver: boolean }
  | { type: "size"; width: number; height: number }
  | { type: "input"; buttons: number; touch?: { x: number; y: number } }
  | { type: "social"; action: SocialAction }
  | { type: "skip"; stage: Opening }
  | { type: "capture"; reply: MessagePort }
  | { type: "listen" };

export type ChatEvent =
  | { type: "plates"; plates: ReturnType<Renderer["nameplates"]> }
  | Exclude<SocialEvent, { type: "treasure" | "card" }>
  | { type: "treasure"; text: string }
  | (Extract<SocialEvent, { type: "card" }> & { tables: Tables });

export type ToPage =
  | { type: "reader"; lines: ReturnType<Renderer["readerText"]> }
  | { type: "portrait"; url: string }
  | { type: "social"; event: ChatEvent }
  | {
      type: "layout";
      layout: string;
      guestCard: boolean;
      skip: Opening | undefined;
      party: PartyVitals | null;
      windows: Rect[];
      map: MapImage | null;
    }
  | { type: "closed"; code: number; reason: string; badStart?: boolean }
  /** Once a second: milliseconds from an input to the picture that answers it, how long pictures waited, the work each took; and what came in. */
  | { type: "feel"; answer: number; wait: number; work: number; pictures: number; kilobytes: number };

const page = globalThis as unknown as { postMessage(message: ToPage): void; onmessage: unknown };

let game: Promise<Game | undefined> | undefined;
page.onmessage = async ({ data }: MessageEvent<FromPage>) => {
  if (data.type === "start") {
    game = start(data).catch((e: unknown) => {
      page.postMessage({
        type: "closed",
        code: 4003,
        reason: e instanceof Error ? e.message : "Couldn’t open the display",
      });
      return undefined;
    });
    return;
  }
  const started = await game;
  if (data.type === "capture") {
    data.reply.postMessage((await started?.capture()) ?? null);
    data.reply.close();
  } else if (data.type === "size") started?.resize(data.width, data.height);
  else if (data.type === "display") started?.display(data.classic, data.touch, data.saver);
  else if (data.type === "input") started?.input(data.buttons, data.touch);
  else if (data.type === "social") started?.send(data.action);
  else started?.send(data);
};

type Start = Extract<FromPage, { type: "start" }>;

async function start(options: Start) {
  const files = new FileReaderSync();
  const rom = new Rom(
    (offset, length) => new Uint8Array(files.readAsArrayBuffer(options.rom.slice(offset, offset + length))),
  );
  const labels = options.translation
    ? await loadLanguage(options.translation).catch(() => undefined)
    : undefined;
  return new Game(options, rom, await loadFonts(rom, self.fonts), labels);
}

class Game {
  readonly #canvas: OffscreenCanvas;
  readonly #socket: WebSocket;
  readonly #decoder: Decoder;
  readonly #renderer: Renderer;
  readonly #play: ReturnType<typeof feed>;
  readonly #clock = new Clock();
  readonly #turn: FieldTurn;
  readonly #menu = new FieldMenu();
  #showingMenuPreview = false;
  readonly #rate = new DrawRate();
  /** Pictures that came in and aren't due yet. */
  #waiting: Update[] = [];
  #inputNumber = 0;
  #pressed = false;
  #reader = "[]";
  #layout = "";
  #badStart = false;
  #plates = "[]";
  #free = 0;
  #nextPortrait = 0;
  #skip: Opening | undefined;
  #party: PartyVitals | null = null;
  #map: MapImage | null = null;
  /** When each input that wasn't answered yet was sent. */
  readonly #unanswered = new Map<number, number>();
  #feel = { answer: 0, work: 0, pictures: 0, bytes: 0, since: 0 };

  constructor({ canvas, address, sound, isPhone }: Start, rom: Rom, fonts: GameFont[], labels?: Dictionary) {
    this.#canvas = canvas;
    this.#renderer = new Renderer(canvas, { mostScale: isPhone ? 4 : 12, fonts, rom, labels });
    const art = new ArtReader(rom);
    this.#decoder = new Decoder(art);
    this.#turn = new FieldTurn();
    this.#play = feed(rom, sound);
    this.#socket = new WebSocket(address);
    this.#socket.binaryType = "arraybuffer";
    this.#socket.onopen = () => this.send({ type: "online" });
    let tables: Tables | undefined;
    this.#socket.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
      if (typeof data !== "string") {
        if (this.#socket.readyState !== WebSocket.OPEN) return;
        return this.#receive(new Uint8Array(data));
      }
      const event: SocialEvent = JSON.parse(data);
      if (event.type === "treasure") {
        tables ??= treasureTables(rom);
        page.postMessage({ type: "social", event: { type: "treasure", text: treasureLine(tables, event) } });
      } else if (event.type === "card") {
        tables ??= treasureTables(rom);
        page.postMessage({ type: "social", event: { ...event, tables } });
      } else page.postMessage({ type: "social", event });
    };
    const heartbeat = setInterval(() => this.send({ type: "heartbeat" }), 4000);
    this.#socket.onclose = ({ code, reason }) => {
      clearInterval(heartbeat);
      page.postMessage({ type: "closed", code, reason, badStart: this.#badStart });
    };
    requestAnimationFrame(this.#draw);
  }

  async capture() {
    try {
      this.#renderer.draw();
      return await this.#canvas.convertToBlob();
    } catch {
      return null;
    }
  }

  resize(width: number, height: number) {
    if (this.#menu.pending) this.#menu.reset();
    this.#canvas.width = width;
    this.#canvas.height = height;
    this.#renderer.draw();
  }

  display(classic: boolean, touch: boolean, saver: boolean) {
    if (classic || (this.#menu.pending && touch !== this.#renderer.touch)) this.#menu.reset();
    this.#rate.saver = saver;
    this.#renderer.classic = classic;
    this.#renderer.touch = touch;
  }

  input(buttons: number, point?: { x: number; y: number }) {
    if (this.#menu.defer(buttons, point)) {
      if (this.#pressed) this.#submit(0);
      return;
    }
    this.#submit(buttons, point);
  }

  #submit(buttons: number, point?: { x: number; y: number }) {
    if (this.#socket.readyState !== WebSocket.OPEN) return;
    const touch = point && this.#renderer.pen(point);
    this.#pressed = !!(buttons || touch);
    this.#unanswered.set(++this.#inputNumber, performance.now());
    this.send({ type: "input", number: this.#inputNumber, buttons, ...(touch && { touch }) });
    const now = performance.now();
    const menu = this.#menu.input(buttons, this.#inputNumber, now, !!point);
    if (menu) {
      this.#showingMenuPreview = true;
      this.#renderer.draw(true, menu);
    }
    const preview = !this.#menu.pending && !point && this.#turn.input(buttons, this.#inputNumber, now);
    if (preview) {
      this.#renderer.previewTurn(preview);
      this.#renderer.draw();
    }
  }

  send(message: ClientMessage) {
    if (this.#socket.readyState === WebSocket.OPEN) this.#socket.send(JSON.stringify(message));
  }

  #receive(message: Uint8Array) {
    const start = performance.now();
    if (this.#waiting.length >= 120) {
      this.#socket.close(4000, "Display paused");
      return;
    }
    let update: Update;
    try {
      update = this.#decoder.decode(message);
    } catch {
      // The next delta depends on this one. Reconnect for a full picture.
      this.#badStart = !this.#layout;
      this.#socket.close(4000, "Display out of sync");
      return;
    }
    if (update.frame) this.#clock.arrived(update.frame, performance.now());
    this.#waiting.push(update);
    this.#feel.bytes += message.length;
    this.#feel.work += performance.now() - start;
  }

  #draw = (now: number) => {
    requestAnimationFrame(this.#draw);
    if (!this.#rate.due(now)) return;
    const start = performance.now();
    let latest: Update | undefined;
    const { memory } = this.#renderer;
    for (;;) {
      const update = this.#waiting[0];
      if (!update || (update.frame ? this.#clock.due(update.frame) > now + 1 : this.#waiting.length < 2))
        break;
      // Layout may select an intermediate frame as the clean background
      // behind a menu. Capture it before the next update changes the world.
      if (latest?.frame && this.#renderer.plan?.keepsWorld) this.#renderer.draw(false);
      this.#waiting.shift();
      latest = update;
      memory.now++;
      for (const { address, data, paint } of update.memory) memory.write(address, data, paint);
      this.#renderer.show(update);
      const turn = this.#turn.show(update, now);
      if (turn) this.#renderer.previewTurn(turn);
      const plan = this.#renderer.plan;
      if (plan && this.#renderer.showHud && !this.#renderer.classic && !plan.world.moved.length)
        this.#menu.show(
          update,
          this.#renderer.fieldPicture,
          plan.flat.moved,
          plan.world.menuButton !== undefined,
        );
      else this.#menu.reset();
      if (!update.frame) {
        this.#renderer.draw(false);
        continue;
      }
      this.#free = update.scene.hero ? this.#free + 1 : 0;
      this.#skip = update.scene.skip;
      this.#party = update.scene.vitals ?? null;
      this.#play(update.sound);
      this.#answered(update.input);
      this.#feel.pictures++;
    }
    const menu = this.#menu.preview(now);
    if (!latest && !menu && this.#showingMenuPreview) this.#renderer.draw();
    this.#showingMenuPreview = !!menu;
    if (latest) {
      // The Classic presentation omits the Enhanced background pass.
      if (this.#renderer.classic && this.#renderer.plan?.keepsWorld) this.#renderer.draw(false);
      this.#renderer.draw(true, menu);
      const next = this.#menu.take(now);
      const hit = next?.point && this.#renderer.pen(next.point);
      if (next && (!next.point || panelTap(next.point, hit, this.#renderer.displayed, this.#canvas))) {
        this.#submit(next.buttons, next.point);
        // The server holds both edges through the game's input sampling.
        if (next.released) this.#submit(0);
      }
      if (!menu && this.#free >= 90 && now >= this.#nextPortrait && this.#renderer.displayed) {
        this.#nextPortrait = now + 2000;
        // Capture before WebGL releases the back buffer. A thumbnail failure
        // must never interrupt the game or erase an earlier good portrait.
        void portrait(this.#canvas, this.#renderer.displayed, latest)
          .then((blob) => {
            if (!blob) return;
            page.postMessage({ type: "portrait", url: new FileReaderSync().readAsDataURL(blob) });
            this.#nextPortrait = now + 120000;
          })
          .catch(() => {});
      }
      const plan = this.#renderer.plan;
      const layout = this.#renderer.classic
        ? "classic"
        : plan?.pieces.some((p) => p.from === "second" && p.part.w === 256 && p.to.w < 256)
          ? "pages"
          : this.#renderer.fieldMenu || menu
            ? "menu"
            : "field";
      const hud = this.#renderer.showHud && (layout === "field" || layout === "menu");
      const party = hud ? this.#party : null;
      // Dialogue clears the party and place name but keeps the map.
      const map = hud && !party?.battle ? this.#renderer.minimap() : null;
      const windows = party || map ? this.#renderer.windows() : [];
      // Talking to a guest replaces the map with their profile in the upper right.
      const guestCard = latest.guests.length > 0 && layout === "field" && !map;
      // Movement of a nameplate does not require another copy of the minimap.
      const plates = this.#renderer.nameplates(latest.scene.ghosts);
      const positions = JSON.stringify(plates);
      if (positions !== this.#plates) {
        this.#plates = positions;
        page.postMessage({ type: "social", event: { type: "plates", plates } });
      }
      const lines = this.#renderer.readerText();
      if (lines.length || this.#reader !== "[]") {
        const key = JSON.stringify(lines);
        if (key !== this.#reader) {
          this.#reader = key;
          page.postMessage({ type: "reader", lines });
        }
      }
      const message = { type: "layout", layout, guestCard, skip: this.#skip, party, windows } as const;
      const key = JSON.stringify(message);
      if (this.#layout !== key || this.#map !== map) {
        this.#layout = key;
        this.#map = map;
        page.postMessage({ ...message, map });
      }
    }
    this.#feel.work += performance.now() - start;
    this.#tell(now);
  };

  #answered(input: number) {
    for (const [number, sent] of this.#unanswered) {
      if (number > input) break;
      this.#feel.answer = performance.now() - sent;
      this.#unanswered.delete(number);
    }
  }

  #tell(now: number) {
    const { answer, work, pictures, bytes, since } = this.#feel;
    if (now - since < 1000) return;
    page.postMessage({
      type: "feel",
      answer,
      wait: this.#clock.wait,
      work: work / pictures,
      pictures,
      kilobytes: bytes / 1024,
    });
    this.#feel = { answer, work: 0, pictures: 0, bytes: 0, since: now };
  }
}
