import { type Opening, STALE_CLIENT } from "@dqix/wire/messages";
import { useCallback, useEffect, useRef, useState } from "react";
import { openingKeys, trackKeys } from "../game/input.ts";
import { play } from "../game/play.ts";
import { reconnect } from "../game/reconnect.ts";
import { touchMode, touchPad } from "../game/touch.ts";
import type { ChatEvent, ToPage } from "../game/worker.ts";
import type { Language } from "../language";
import { preference, remember } from "../preferences";
import { ReaderState } from "../reader/history";
import { Reader } from "../reader/Reader";
import { Chat } from "./Chat.tsx";
import { Controls } from "./Controls.tsx";
import { Minimap } from "./Minimap.tsx";
import { SkipAsk } from "./Skip.tsx";
import { TouchControls } from "./TouchControls.tsx";
import { gamePoint, gameRect } from "./turn";

type Props = {
  rom: Blob;
  hero: string;
  files: string[];
  language: Language;
  setLanguage: (language: Language) => void;
  exit: (signIn?: boolean) => void;
};
export function GameView({ rom, hero, files, language, setLanguage, exit }: Props) {
  // A language preference change must not restart a running game.
  const [bootLanguage] = useState(language);
  const [reader] = useState(() => new ReaderState());
  const [reading, setReading] = useState(false);
  const [asking, setAsking] = useState<Opening>();
  const blocked = useRef(false);
  const ask = useCallback((stage: Opening) => {
    blocked.current = true;
    setAsking(stage);
  }, []);
  const question = useRef<HTMLDivElement>(null);
  const answer = useCallback(
    (yes: boolean) => {
      if (yes && asking) current.current?.skip(asking);
      setAsking(undefined);
    },
    [asking],
  );
  const [expired, setExpired] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState("Connecting…");
  const [controls, setControls] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [saver, setSaver] = useState(() => preference("dqix.saver") === "on");
  const [classic, setClassic] = useState(() => preference("display") === "classic");
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        reader.open ||
        card.current ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        asking ||
        message
      )
        return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "?" || (controls && e.key === "Escape")) {
        if (!e.repeat) setControls(!controls);
        e.preventDefault();
      } else if (!controls) return;
      e.stopPropagation();
    };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [asking, controls, message, reader]);
  const current = useRef<ReturnType<typeof play> | null>(null);
  const receiver = useRef<((event: ChatEvent) => void) | null>(null);
  const subscribe = useCallback((receive: (event: ChatEvent) => void) => {
    receiver.current = receive;
    return () => {
      receiver.current = null;
    };
  }, []);
  const failures = useRef(0);
  const badStart = useRef(false);
  const [hud, setHud] = useState<Extract<ToPage, { type: "layout" }>>();
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = surface.current;
    if (!canvas) return;
    const url = new URL("/game", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const build = new URL(import.meta.url).pathname;
    url.searchParams.set("build", build);
    url.searchParams.set("hero", hero);
    url.searchParams.set("language", String(typeof bootLanguage === "number" ? bootLanguage : 1));
    let stopRetry: (() => void) | undefined;
    function signIn() {
      setExpired(true);
      setMessage("Your session has ended.");
    }
    function refresh() {
      setMessage("The game has changed. Refresh the page to continue.");
      // A proxy can return the same old page. Only reload if we can record this attempt.
      try {
        const key = `reloaded:${build}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          location.reload();
        }
      } catch {
        // Private browsing may disable storage.
      }
    }
    let closed = false;
    let opening: Opening | undefined;
    const skipKeys = openingKeys();
    const translation = typeof bootLanguage === "string" ? bootLanguage.slice(5) : null;
    const game = play(canvas, rom, url.href, translation, (m) => {
      if (closed) return;
      if (m.type === "reader") reader.update(m.lines);
      if (m.type === "portrait") {
        remember(`portrait:${hero}`, m.url);
      }
      if (m.type === "social") receiver.current?.(m.event);
      if (m.type === "layout") {
        failures.current = 0;
        badStart.current = false;
        opening = m.skip;
        setAsking((stage) => (stage === m.skip ? stage : undefined));
        setMessage("");
        const dpr = devicePixelRatio;
        setHud({
          ...m,
          windows: m.windows.map((r) => ({ x: r.x / dpr, y: r.y / dpr, w: r.w / dpr, h: r.h / dpr })),
        });
      }
      if (m.type !== "closed") return;
      closed = true;
      reader.update([]);
      setReading(false);
      setAsking(undefined);
      setControls(false);
      game.stop();
      if (m.code === STALE_CLIENT) return refresh();
      if (m.badStart) {
        if (badStart.current) return setMessage("Couldn’t read the game picture. Refresh the page to retry.");
        badStart.current = true;
      }
      if (m.code === 1006 || m.code === 4000 || m.code === 1001) {
        setMessage("Reconnecting…");
        stopRetry = reconnect(
          hero,
          () => Math.min(8000, 500 * 2 ** Math.min(failures.current++, 4)),
          (result, currentBuild) => {
            if (result === "ready" && currentBuild && currentBuild !== build) return refresh();
            if (result === "ready") setAttempt((a) => a + 1);
            else if (result === "missing") setMessage("This Hero is no longer available.");
            else signIn();
          },
        );
      } else if (m.code === 4001) {
        signIn();
      } else setMessage(m.reason || "Connection lost");
    });
    current.current = game;
    const keys = trackKeys();
    let last = 0;
    let frame = 0;
    let inPanel = false;
    let pointer: { x: number; y: number } | undefined;
    let lastPointer: typeof pointer;
    function send(buttons: number) {
      if ((last === buttons && lastPointer === pointer) || closed) return;
      last = buttons;
      lastPointer = pointer;
      game.input(buttons, pointer);
    }
    const release = () => {
      pointer = undefined;
      touchPad.clear();
      send(0);
    };
    const position = (e: PointerEvent) => {
      const rect = gameRect(canvas.getBoundingClientRect());
      const p = gamePoint(e.clientX, e.clientY);
      return { x: (p.x - rect.x) / rect.w, y: (p.y - rect.y) / rect.h };
    };
    canvas.onpointerdown = (e) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      pointer = position(e);
      send(last);
    };
    canvas.onpointermove = (e) => {
      if (canvas.hasPointerCapture(e.pointerId)) pointer = position(e);
    };
    canvas.onlostpointercapture = () => {
      pointer = undefined;
      send(last);
    };
    function sample() {
      if (closed) return;
      const {
        keys: held,
        sticks: { lx, ly, rx },
      } = keys.read();
      let buttons = held;
      if (Math.hypot(lx, ly) > 8000) {
        if (Math.abs(lx) > Math.abs(ly) * 0.414) buttons |= lx < 0 ? 32 : 16;
        if (Math.abs(ly) > Math.abs(lx) * 0.414) buttons |= ly < 0 ? 64 : 128;
      }
      if (Math.abs(rx) > 15000) buttons |= rx < 0 ? 512 : 256;
      // A controller button used to answer must be released before it
      // can choose an action. Movement may already be held at the exit.
      if (blocked.current && !question.current) {
        if (!(buttons & 3)) blocked.current = false;
        buttons &= ~3;
      }
      if (panel.current || card.current || reader.open) inPanel = true;
      else if (!buttons) inPanel = false;
      const skip = skipKeys(buttons, !!opening);
      if (skip.ask && opening && !inPanel && !question.current && !document.hidden) ask(opening);
      if (question.current || inPanel) release();
      else send(document.hidden ? 0 : skip.buttons);
    }
    // Send button edges as soon as the keyboard or touch controls see them.
    // Keep polling for gamepads, stick motion and the end of short taps.
    function poll() {
      if (closed) return;
      sample();
      game.flush(performance.now());
      frame = requestAnimationFrame(poll);
    }
    poll();
    const edges = ["keydown", "keyup", "pointerdown", "pointerup", "pointercancel"];
    for (const edge of edges) addEventListener(edge, sample);
    addEventListener("blur", release);
    document.addEventListener("visibilitychange", release);
    addEventListener("keydown", game.listen);
    addEventListener("pointerdown", game.listen);
    return () => {
      if (!closed) game.stop();
      closed = true;
      canvas.onpointerdown = canvas.onpointermove = canvas.onlostpointercapture = null;
      stopRetry?.();
      current.current = null;
      touchPad.clear();
      cancelAnimationFrame(frame);
      for (const edge of edges) removeEventListener(edge, sample);
      keys.dispose();
      removeEventListener("blur", release);
      document.removeEventListener("visibilitychange", release);
      removeEventListener("keydown", game.listen);
      removeEventListener("pointerdown", game.listen);
    };
  }, [rom, hero, bootLanguage, attempt, ask, reader]);
  useEffect(() => {
    const update = () => current.current?.display(classic, touchMode.get(), saver);
    update();
    return touchMode.subscribe(update);
  }, [classic, saver, attempt, rom, hero, bootLanguage]);
  // The field menu opens immediately to the left of the minimap.
  const toolbar =
    hud?.guestCard || (hud && (hud.layout === "field" || hud.layout === "menu") && !hud.party && !hud.skip)
      ? "left-1/2 -translate-x-1/2 top-1"
      : hud?.map && hud.layout === "menu"
        ? "right-2 top-[calc(var(--map-size)+36px)] flex-col items-end gap-1"
        : hud?.map
          ? "right-[calc(var(--map-size)+16px)] top-1"
          : "right-2 top-1";
  return (
    <div
      className="game relative h-full overflow-hidden [--map-size:min(clamp(112px,11vw,210px),22vmin)]"
      data-touch-layout={hud?.layout ?? "field"}
    >
      <canvas key={`surface-${attempt}`} ref={surface} className="block h-full w-full" />
      {typeof bootLanguage === "string" && !classic && !message && !asking && !controls && (
        <Reader
          reader={reader}
          onChange={setReading}
          capture={() => current.current?.capture() ?? Promise.resolve(null)}
        />
      )}
      {hud && !message && <Minimap map={hud.map} windows={hud.windows} talking={!hud.party} />}
      <Chat
        key={`chat-${attempt}`}
        hero={hero}
        asking={!!asking || controls || reading || !!message}
        hud={message ? undefined : hud}
        cardRef={card}
        compact={!!hud?.guestCard || !!hud?.party?.battle || !hud?.party || hud.layout !== "field"}
        subscribe={subscribe}
        send={(action) => current.current?.social(action)}
      />
      <TouchControls />
      <div
        className={`absolute z-20 flex text-sm max-[760px]:text-xs font-bold text-white *:[text-shadow:0_1px_2px_#000,0_0_4px_#000,0_0_1px_#000] ${toolbar} ${hud?.map && hud.layout === "menu" ? "" : "gap-4 max-[760px]:gap-2"}`}
      >
        {hud?.skip && !message && !asking && (
          <button type="button" onClick={() => hud.skip && ask(hud.skip)}>
            Skip
          </button>
        )}
        <button type="button" onClick={() => setControls(true)}>
          Controls
        </button>
        {document.fullscreenEnabled && (
          <button
            type="button"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            Fullscreen
          </button>
        )}
        <button type="button" onClick={() => exit()}>
          Heroes
        </button>
      </div>
      {controls && (
        <div ref={panel}>
          <Controls
            files={files}
            language={language}
            setLanguage={setLanguage}
            classic={classic}
            saver={saver}
            close={() => setControls(false)}
            exit={() => exit()}
            setClassic={(value) => {
              setClassic(value);
              remember("display", value ? "classic" : "enhanced");
            }}
            setSaver={(value) => {
              setSaver(value);
              remember("dqix.saver", value ? "on" : "off");
            }}
          />
        </div>
      )}
      {asking && (
        <div ref={question}>
          <SkipAsk answer={answer} />
        </div>
      )}
      {message && (
        <div className="absolute inset-0 z-30 grid place-items-center bg-black/70">
          <div className="win grid gap-3 p-5 text-center" role="status">
            {message}
            <button type="button" className="text-gold" onClick={() => exit(expired)}>
              {expired ? "Sign in" : "Your Heroes"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
