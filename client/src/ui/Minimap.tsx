import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Rect } from "../render/layout.ts";
import { DIAMETER, type MapImage, PLATE_HEIGHT } from "../render/minimap.ts";

function draw(canvas: HTMLCanvasElement, source: OffscreenCanvas, map: MapImage) {
  const size = Math.round(canvas.clientWidth * devicePixelRatio);
  if (!size) return;
  source
    .getContext("2d")
    ?.putImageData(new ImageData(new Uint8ClampedArray(map.terrain.buffer), DIAMETER), 0, 0);
  if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, 0, 0, size, size);
  const dot = (x: number, y: number, color: string) => {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, size / 48), 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = Math.max(1, size / 160);
    ctx.stroke();
  };
  const scale = size / DIAMETER;
  for (const { x, y } of map.others) {
    if (Math.hypot(x, y) < DIAMETER / 2) dot(size / 2 + x * scale, size / 2 + y * scale, "#7d7");
  }
  dot(size / 2, size / 2, "#fff");
}

type Props = { map: MapImage | null; windows: readonly Rect[]; talking: boolean };

export function Minimap({ map, windows, talking }: Props) {
  const disc = useRef<HTMLCanvasElement>(null);
  const plate = useRef<HTMLCanvasElement>(null);
  const [source] = useState(() => new OffscreenCanvas(DIAMETER, DIAMETER));
  const [on, setOn] = useState(true);

  useEffect(() => {
    const toggle = (e: KeyboardEvent) => {
      if (e.code !== "KeyN" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      setOn((wasOn) => !wasOn);
    };
    addEventListener("keydown", toggle);
    return () => removeEventListener("keydown", toggle);
  }, []);

  useLayoutEffect(() => {
    const canvas = disc.current;
    const place = plate.current;
    if (!canvas || !place || !map) return;
    if (map.plate) {
      place.width = map.plate.length / PLATE_HEIGHT;
      place.height = PLATE_HEIGHT;
      place
        .getContext("2d")
        ?.putImageData(new ImageData(new Uint8ClampedArray(map.plate.buffer), place.width), 0, 0);
    }
    const position = () => {
      const covered = (el: HTMLElement) => {
        const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = el;
        return windows.some((r) => x < r.x + r.w && r.x < x + w && y < r.y + r.h && r.y < y + h);
      };
      canvas.classList.toggle("off", !on || covered(canvas));
      place.classList.toggle("off", !map.plate || talking || covered(place));
      if (on) draw(canvas, source, map);
    };
    const observer = new ResizeObserver(position);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [map, windows, talking, on, source]);

  // A warp can remount the map behind an open menu. Keep both canvases hidden
  // until the first ResizeObserver callback checks for overlapping windows.
  if (!map) return null;
  return (
    <>
      <canvas
        ref={disc}
        aria-label="Minimap"
        className="minimap off pointer-events-none absolute right-2 top-2 size-(--map-size) rounded-full bg-black/35 transition-[opacity,visibility] duration-150 [&.off]:invisible [&.off]:opacity-0"
      />
      <canvas
        ref={plate}
        aria-label="Location"
        className="place off pointer-events-none absolute right-2 top-[calc(var(--map-size)+14px)] h-4 max-w-(--map-size) object-contain object-right [image-rendering:pixelated] transition-[opacity,visibility] duration-150 [&.off]:invisible [&.off]:opacity-0"
      />
    </>
  );
}
