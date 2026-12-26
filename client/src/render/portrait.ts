import { drawingRange } from "@dqix/wire/model/drawing";
import type { Update } from "@dqix/wire/stream";
import { Geometry, type Polygons } from "./geometry.ts";
import type { Plan } from "./layout.ts";
import { meshBounds } from "./mesh.ts";
import { fit } from "./present.ts";

function project({ positions, vertexCount, meshes }: Polygons, plan: Plan, width: number, height: number) {
  const main = plan.pieces.find((p) => p.from === "main");
  if (!main) return;
  const bounds = meshBounds(meshes, true);
  if (!bounds) return;
  let { left, right, top: head, bottom: feet } = bounds;
  for (let i = 0; i < vertexCount * 4; i += 4) {
    const w = positions[i + 3] ?? 0;
    if (w <= 0) return;
    const x = 128 * (1 + (positions[i] ?? 0) / w);
    const y = 96 * (1 - (positions[i + 1] ?? 0) / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    head = Math.min(head, y);
    feet = Math.max(feet, y);
  }
  const tall = feet - head;
  const { part, to } = main;
  const { x, y, zoom } = fit(plan, width, height);
  const sx = (zoom * to.w) / part.w,
    sy = (zoom * to.h) / part.h;
  const u = (left + right) / 2 - part.x,
    v = head - part.y;
  if (tall <= 0 || u < 0 || u >= part.w || v < 0 || v >= part.h) return;
  return { x: x + zoom * to.x + u * sx, y: y + zoom * to.y + v * sy, tall, part, u, v, sx, sy };
}

/** A visible head can still have a label when a padded crop would be clipped. */
export function nameplate(model: Polygons, plan: Plan, width: number, height: number) {
  const point = project(model, plan, width, height);
  if (!point) return;
  return { x: Math.round(point.x) / width, y: Math.round(point.y) / height };
}

export function portraitBox(model: Polygons, plan: Plan, width: number, height: number) {
  const box = project(model, plan, width, height);
  if (!box || box.tall < 16) return;
  const { tall, part, sx, sy } = box;
  const h = tall * 1.08,
    w = h * 0.75;
  const u = box.u - w / 2,
    v = box.v - tall * 0.02;
  if (u < 0 || v < 0 || u + w > part.w || v + h > part.h) return;
  return { x: box.x - (w * sx) / 2, y: box.y - tall * 0.02 * sy, w: w * sx, h: h * sy };
}

export async function portrait(canvas: OffscreenCanvas, plan: Plan, picture: Update) {
  const { scene } = picture;
  if (!scene.hero) return;
  const model = new Geometry().run(drawingRange(picture, ...scene.hero));
  const box = portraitBox(model, plan, canvas.width, canvas.height);
  if (!box) return;
  const photo = new OffscreenCanvas(96, 128);
  const ctx = photo.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, box.x, box.y, box.w, box.h, 0, 0, 96, 128);
  const { data } = ctx.getImageData(0, 0, 96, 128);
  let brightness = 0;
  for (let i = 0; i < data.length; i += 4)
    brightness += (data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0);
  if (brightness < 12 * 96 * 128 * 3) return;
  return photo.convertToBlob({ type: "image/jpeg", quality: 0.9 });
}
