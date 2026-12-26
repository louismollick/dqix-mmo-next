/**
 * Shows a game on a canvas. The server's game leaves what it wants to show in the DS's own terms (see
 * @dqix/wire/picture); this is where that becomes pixels.
 *
 *   const renderer = new Renderer(canvas, { side: 43 });
 *   renderer.load(picture);                        // a whole picture, or only what changed:
 *   renderer.memory.now++;
 *   renderer.memory.write(0x06000800, bytes);
 *   renderer.show({ drawing, lists, models, scene, movie });
 *   renderer.draw();                               // on the canvas, at the size it has now
 *
 * `show` once for each of the game's pictures (60 a second), `draw` after it. What didn't change isn't drawn
 * again. The 3D commands are run when `drawing` is another array than before: pass the same one while the game
 * has no new 3D picture.
 */
import type { Rom } from "@dqix/rom/rom";
import { ArtReader } from "@dqix/wire/art";
import type { Drawing } from "@dqix/wire/model/drawing";
import { OVERLAY, type Picture } from "@dqix/wire/picture";
import type { DisplayGhost as Ghost } from "@dqix/wire/stream";
import { Decoder } from "@dqix/wire/stream";
import { TextureReader, type Textures } from "@dqix/wire/textures";
import { readerLines } from "../game/reader-text";
import type { Dictionary } from "../language";
import { Composer, type Screen } from "./compose.ts";
import { FlatChip, type FlatPicture } from "./flat.ts";
import type { GameFont } from "./fonts.ts";
import { Geometry } from "./geometry.ts";
import { GhostModel } from "./ghost.ts";
import { Ink, LetterDrawer } from "./ink.ts";
import { Layout, type Plan, type Rect } from "./layout.ts";
import { Fonts } from "./letters.ts";
import { Memory } from "./memory.ts";
import { FieldMap } from "./minimap.ts";
import { Movies } from "./movies.ts";
import { nameplate } from "./portrait.ts";
import { type Cut, fit, Presenter } from "./present.ts";
import { backgroundCrop, classic, extraWidth, stylus } from "./screens.ts";
import { findFlatParts } from "./windows.ts";
import { World } from "./world.ts";

export type Options = {
  /** Pin a width for reference captures. Normally the world fills the canvas. */
  side?: number;
  /** The most pixels to draw for each of the DS's: 4 on phones, whose screens hide the difference. */
  mostScale?: number;
  /** The game's fonts (typefaces.ts): text is drawn sharp. */
  fonts?: readonly GameFont[];
  labels?: Dictionary | undefined;
  /** The player's ROM: movies are played from it. */
  rom?: Rom;
};

/** For how many pictures a new size must stay before the 3D is drawn at another scale. */
const SETTLED = 30;

export class Renderer {
  readonly memory = new Memory();
  readonly world: World;
  readonly geometry = new Geometry();
  private turnGeometry?: Geometry;
  private showing = this.geometry;
  /** The layout now: where the screens are on the canvas. */
  plan: Plan | undefined;
  /** How many pixels are drawn for each of the DS's. */
  scale = 0;
  classic = false;
  touch = false;
  fieldMenu = false;
  showHud = false;

  private readonly fieldMap = new FieldMap();

  nameplates(labels: Picture["scene"]["ghosts"]) {
    const plan = this.displayed;
    const { width, height } = this.canvas;
    if (!plan || !labels || !width || !height) return [];
    return this.ghosts.flatMap((model, i) => {
      const id = labels[i];
      if (!id) return [];
      const point = nameplate(model.polygons, plan, width, height);
      return point ? [{ id, ...point }] : [];
    });
  }

  readerText() {
    if (!this.displayed || !this.ink?.book || this.classic) return [];
    const main = this.shown.main.hasWorld
      ? [...this.mainScreen.text, ...this.world.textures.text]
      : this.mainScreen.text;
    return readerLines(this.displayed, this.canvas.width, this.canvas.height, main, this.secondScreen.text);
  }

  minimap() {
    if (this.memory.mainOnTop || !this.shown.main.hasWorld) return null;
    return this.fieldMap.read(this.second, this.memory);
  }

  /** Bounds in canvas pixels of game windows that can cover the HUD. */
  windows(): Rect[] {
    const plan = this.displayed;
    if (!plan) return [];
    const { zoom, x, y } = fit(plan, this.canvas.width, this.canvas.height);
    const rects = plan.pieces.filter((p) => p.from === "second").map((p) => p.to);
    for (const box of [...plan.world.moved, ...plan.flat.moved])
      rects.push({
        x: box.left + plan.side * (plan.movesWindows ? 2 : 1),
        y: box.top,
        w: box.right - box.left,
        h: box.bottom - box.top,
      });
    return rects.map((r) => ({ x: x + r.x * zoom, y: y + r.y * zoom, w: r.w * zoom, h: r.h * zoom }));
  }

  /** The layout actually on the canvas is also the coordinate system for clicks. */
  /** Actual screen positions after the Classic layout, if selected. */
  displayed: Plan | undefined;
  pen(point: { x: number; y: number }) {
    return (
      this.displayed &&
      stylus(this.displayed, this.canvas.width, this.canvas.height, this.memory.mainOnTop, point)
    );
  }

  private readonly gl: WebGL2RenderingContext;
  private readonly main: FlatChip;
  private readonly second: FlatChip;
  private readonly mainScreen: Composer;
  private readonly secondScreen: Composer;
  private readonly presenter: Presenter;
  private readonly layout: Layout;
  private readonly ink: Ink | undefined;
  private readonly movies: Movies | undefined;
  /** What the two chips show, or the movies in their place. */
  private shown: { main: FlatPicture; second: FlatPicture };
  private readonly ghosts: GhostModel[] = [];
  private drawing: Uint32Array | undefined;
  private held: (Screen & { scale: number }) | undefined;
  private scaleWanted = { scale: 0, since: 0 };
  private worldKey = "";
  private worldAt = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement | OffscreenCanvas,
    private readonly options: Options,
  ) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error("This browser has no WebGL2");
    this.gl = gl;
    const fonts = options.fonts && new Fonts(options.fonts);
    const ink = fonts && new Ink(fonts, options.labels);
    const drawer = ink && new LetterDrawer(gl, ink);
    this.ink = ink;
    this.world = new World(gl, this.memory, ink);
    this.main = new FlatChip(this.memory, this.memory.main, fonts);
    this.second = new FlatChip(this.memory, this.memory.second, fonts);
    this.mainScreen = new Composer(gl, drawer);
    this.secondScreen = new Composer(gl, drawer);
    this.presenter = new Presenter(gl);
    this.layout = new Layout();
    this.movies = options.rom && new Movies(options.rom, options.fonts ?? []);
    this.shown = { main: this.main.picture, second: this.second.picture };
  }

  /** Takes over a whole picture. */
  load(picture: Picture & Drawing) {
    this.memory.load(picture.memory, picture.origins, this.options.rom);
    if (!picture.guestModels?.length && !picture.bindings?.length)
      return this.show({ ...picture, textures: [] });
    if (!this.options.rom) throw new Error("Named textures require the local ROM");
    const art = new ArtReader(this.options.rom);
    const reader = new TextureReader(art);
    const textures = picture.bindings?.map((s) => reader.resolve(s)) ?? [];
    const guests = new Decoder(art).readGuests(picture.guestModels ?? []);
    this.show({ ...picture, guests, textures });
  }

  /** The game's next picture, once `memory` is up to date. */
  show({
    drawing,
    lists,
    models,
    scene,
    movie,
    ghosts = [],
    guests = [],
    textures,
  }: Omit<Picture, "memory"> &
    Drawing & { ghosts?: readonly Ghost[]; guests?: readonly Ghost[]; textures?: Textures }) {
    this.showing = this.geometry;
    this.ink?.language(scene);
    if (textures && textures !== this.memory.textures) {
      this.memory.textures = textures;
      this.world.textures.bind(textures);
      this.worldKey = "";
    }
    if (this.world.showGuests(guests)) this.worldKey = "";
    while (this.ghosts.length > ghosts.length) {
      this.ghosts.pop()?.textures.dispose();
      this.worldKey = "";
    }
    ghosts.forEach((ghost, i) => {
      this.ghosts[i] ??= new GhostModel(this.gl);
      if (this.ghosts[i].show(ghost)) this.worldKey = "";
    });
    if (drawing !== this.drawing) {
      this.drawing = drawing;
      this.geometry.run({ drawing, lists, models });
    }
    const { upper, lower } = this.movies?.show(movie) ?? {};
    const isMainOnTop = this.memory.mainOnTop;
    const [main, second] = isMainOnTop ? [upper, lower] : [lower, upper];
    this.shown = { main: main ?? this.main.draw(), second: second ?? this.second.draw() };
    this.fieldMenu = scene.overlays[0] === 2;
    this.showHud =
      !movie &&
      !scene.overlays.includes(OVERLAY.CUTSCENE) &&
      (this.shown.second.isMap || !!scene.vitals?.battle);
    this.plan = this.layout.update(
      {
        ...this.shown,
        isMainOnTop,
        polygons: this.geometry.polygons,
        scene,
        movie,
      },
      this.options.side ?? extraWidth(this.canvas.width, this.canvas.height),
    );
  }

  /** Keep replayed field commands out of the game's persistent matrix state. */
  previewTurn(picture: Drawing) {
    this.turnGeometry ??= new Geometry();
    this.turnGeometry.run(picture);
    this.showing = this.turnGeometry;
  }

  get fieldPicture() {
    if (this.fieldMenu && this.shown.main === this.main.picture) this.main.prepareLetters(!!this.ink?.book);
    return this.shown.main;
  }

  /** Draws the picture on the canvas. A local menu never becomes a held background. */
  draw(present = true, preview?: FlatPicture) {
    const { gl, canvas } = this;
    if (!this.plan || gl.isContextLost() || !canvas.width || !canvas.height) return;
    const plan =
      this.classic && present
        ? classic(this.plan, canvas.width, canvas.height, this.memory.mainOnTop, this.touch)
        : this.plan;
    if (present) this.displayed = plan;
    this.settleScale(
      this.classic && present
        ? Math.min(canvas.width / 256, canvas.height / 192)
        : fit(plan, canvas.width, canvas.height).zoom,
    );
    const { scale } = this;
    const uses = (from: string) => plan.pieces.some((piece) => piece.from === from);

    let main: Screen | undefined;
    if (uses("main") || plan.keepsWorld) {
      const picture = preview ?? this.shown.main;
      if (picture === this.main.picture) this.main.prepareLetters(!!this.ink?.book);
      if (picture.hasWorld)
        this.drawWorld(plan, preview && !this.fieldMenu ? plan.world.menuButton : undefined);
      const moves =
        plan.movesWindows && picture.hasWorld
          ? (preview ? findFlatParts(preview, plan.world) : plan.flat).moves
          : undefined;
      const view = { scale, side: plan.side, isNarrow: plan.isNarrow, moves };
      main = this.mainScreen.compose(picture, this.world.texture, view);
      if (plan.keepsWorld && !preview) this.keep(main);
    }
    if (!present) return;
    if (uses("second") && this.shown.second === this.second.picture)
      this.second.prepareLetters(!!this.ink?.book);
    const second = uses("second")
      ? this.secondScreen.compose(this.shown.second, null, { scale, side: 0, isNarrow: false })
      : undefined;

    this.presenter.present(plan, (piece): Cut | undefined => {
      const { from } = piece;
      if (from === "held") {
        if (!this.held) return;
        const { texture, width, scale } = this.held;
        const side = (width / scale - 256) / 2;
        return { texture, layers: null, side, scale, part: backgroundCrop(plan.side, side) };
      }
      const screen = from === "main" ? main : second;
      const composer = from === "main" ? this.mainScreen : this.secondScreen;
      const side = from === "main" ? plan.side : 0;
      return screen && { texture: screen.texture, layers: composer.layers, side, scale };
    });
  }

  /** Draws the 3D, unless nothing it is made of changed. */
  private drawWorld(plan: Plan, hiddenButton?: number) {
    const { memory, showing, scale } = this;
    const { polygons } = showing;
    const at = memory.tables.changedAt(0, 0x90);
    const control = memory.main.registers.halves[0x60 >> 1];
    const key = `${showing === this.geometry} ${polygons.version} ${scale} ${plan.side} ${plan.movesWindows} ${control} ${hiddenButton}`;
    if (key === this.worldKey && at <= this.worldAt) return;
    this.worldKey = key;
    this.worldAt = memory.now;
    const moves = plan.movesWindows ? plan.world.moves : undefined;
    this.world.draw(polygons, { scale, side: plan.side, moves, hiddenButton }, this.ghosts);
  }

  /**
   * The scale to draw at: half again as fine as the window shows, so that edges come out smooth. While a window
   * is being resized it waits, or everything would be made anew for each step.
   */
  private settleScale(zoom: number) {
    const most = Math.min(
      this.options.mostScale ?? 12,
      Math.floor(this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) / 512),
    );
    const scale = Math.max(2, Math.min(most, Math.ceil(zoom * 1.5 - 0.05)));
    const wanted = this.scaleWanted;
    if (scale !== wanted.scale) this.scaleWanted = { scale, since: 0 };
    else wanted.since++;
    if (this.scale === 0 || this.scaleWanted.since >= SETTLED) this.scale = scale;
  }

  /** Keeps the world's picture for later. */
  private keep({ framebuffer, width, height }: Screen) {
    const { gl } = this;
    if (this.held?.width !== width || this.held.height !== height) {
      gl.deleteTexture(this.held?.texture ?? null);
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
      const target = this.held?.framebuffer ?? gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
      this.held = { texture, width, height, framebuffer: target, scale: this.scale };
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.held.framebuffer);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}
