import { Rom } from "@dqix/rom/rom";
import { ArtReader } from "@dqix/wire/art";
import { expandedScene } from "@dqix/wire/commands";
import { ModelResources } from "@dqix/wire/model/drawing";
import { unpackPicture } from "@dqix/wire/picture";
import { Decoder, decodeDrawing } from "@dqix/wire/stream";
import { TextureReader } from "@dqix/wire/textures";
import { Renderer } from "../src/render/renderer.ts";
import { loadFonts } from "../src/render/typefaces.ts";
import { drawScreens } from "./screens.ts";

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("no canvas");

/** Reads the ROM the dev server has. It waits for the answer, which only a page like this may do. */
const readRom = (offset: number, length: number) => {
  const request = new XMLHttpRequest();
  request.open("GET", "/rom", false);
  request.setRequestHeader("range", `bytes=${offset}-${offset + length - 1}`);
  request.overrideMimeType("text/plain; charset=x-user-defined");
  request.send();
  if (request.status !== 206) throw new Error("start the dev server with DQIX_ROM");
  return Uint8Array.from(request.responseText, (c) => c.charCodeAt(0));
};

const rom = new Rom(readRom);
const art = new ArtReader(rom);
const models = new ModelResources(art);
const decoder = new Decoder(art);
const textures = new TextureReader(art);
const options = new URLSearchParams(location.search);
const renderer = new Renderer(canvas, {
  side: 43,
  mostScale: Math.min(innerWidth, innerHeight) < 500 ? 4 : 12,
  // ?letters=ds shows the game's own
  ...(options.get("letters") !== "ds" && { fonts: await loadFonts(rom, document.fonts) }),
  rom,
});
const fitCanvas = () => {
  canvas.width = Math.round(innerWidth * devicePixelRatio);
  canvas.height = Math.round(innerHeight * devicePixelRatio);
};
fitCanvas();
addEventListener("resize", fitCanvas);

const load = async (file: string) => {
  const picture = unpackPicture(new Uint8Array(await (await fetch(`/pictures/${file}`)).arrayBuffer()));
  const { drawing, commands } = decodeDrawing(picture.drawing);
  return {
    ...picture,
    drawing,
    models: models.resolve(drawing),
    textures: picture.bindings?.map((s) => textures.resolve(s)) ?? [],
    guests: decoder.readGuests(picture.guestModels ?? []),
    scene: expandedScene(picture.scene, commands),
  };
};

const toBase64 = (bytes: Uint8Array) => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};

/** What scripts that drive this page call. */
const dev = {
  renderer,
  /** Shows picture files one after the other, as if the game had made them, and returns the last as PNG. */
  async show(files: string[]) {
    for (const picture of await Promise.all(files.map(load))) {
      renderer.memory.load(picture.memory, picture.origins, rom);
      renderer.show(picture);
      renderer.draw();
    }
    return canvas.toDataURL("image/png");
  },
  /** The DS's own screens of a picture file. */
  async screens(file: string) {
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2");
    if (!gl) throw new Error("no WebGL2");
    return toBase64(drawScreens(gl, await load(file)));
  },
};
declare global {
  interface Window {
    dev: typeof dev;
  }
}
window.dev = dev;

const file = options.get("picture");
if (file) dev.show([file]);
