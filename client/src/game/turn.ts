import type { ArtReader } from "@dqix/wire/art";
import { FRAME_MS } from "@dqix/wire/messages";
import { ModelDrawing } from "@dqix/wire/model/drawing";
import type { Update } from "@dqix/wire/stream";
import { decodeDrawing } from "@dqix/wire/stream";

// In the field, each new pose turns at most 1/16 revolution every other tick.
const STEP = Math.PI / 8;
const TOLERANCE = 0.003; // one quantized angle either side of the target
const difference = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The field model starts with a camera and a rotation around the upright axis.
 * Leave other model formats entirely to the server. */
function model({ scene, drawing, frame, movie, heroModel }: Update) {
  if (
    !heroModel ||
    !frame ||
    movie ||
    !scene.hero ||
    scene.skip ||
    !scene.place ||
    scene.vitals?.battle ||
    scene.overlays[0] === 2
  )
    return;
  const source = drawing.subarray(...scene.hero);
  if (source.length < 71 || source[2] !== 0x1016 || source[21] !== 0xc17 || source[58] !== 0xc19) return;
  const words = new Int32Array(source.buffer, source.byteOffset, source.length);
  if (
    words[60] ||
    words[62] ||
    words[64] ||
    words[66] ||
    words[63] !== 4096 ||
    words[59] !== words[67] ||
    words[61] !== -(words[65] ?? 0)
  )
    return;
  const camera = Math.atan2(words[28] ?? 0, words[22] ?? 0);
  return {
    begin: scene.hero[0],
    source,
    heroModel,
    camera,
    facing: Math.atan2(words[65] ?? 0, words[59] ?? 0),
  };
}

/** Rotate matching body and equipment roots before evaluating the model.
 * Skin matrices are then built about the new facing, still at the same feet. */
function rotate(
  models: ModelDrawing,
  update: Update,
  hero: NonNullable<ReturnType<typeof model>>,
  angle: number,
) {
  const { source } = hero;
  const raw = hero.heroModel.slice();
  const yaw = hero.facing + angle;
  const cos = Math.round(4096 * Math.cos(yaw));
  const sin = Math.round(4096 * Math.sin(yaw));
  for (let i = 0; i < raw.length; ) {
    const header = raw[i] ?? 0;
    if (header === 0xc19 && source.subarray(59, 71).every((value, j) => value === raw[i + 1 + j]))
      raw.set([cos, 0, -sin, 0, 4096, 0, sin, 0, cos], i + 1);
    i += 1 + (header >>> 8);
  }
  const preview = decodeDrawing(models.expand(raw, () => {})).drawing;
  if (preview.length !== source.length) return;
  const drawing = update.drawing.slice();
  drawing.set(preview, hero.begin);
  return { drawing, lists: update.lists };
}

/** Begin turning on a D-pad edge. Never extrapolate travel, even on a
 * straight path: the next server tick might hit a wall or another actor. */
export class FieldTurn {
  readonly #models: ModelDrawing;
  constructor(art: ArtReader) {
    this.#models = new ModelDrawing(art);
  }
  #current?: Update;
  #turn:
    | {
        from: number;
        shown: number;
        arc: number;
        camera: number;
        at: number;
        number: number;
        answered?: number;
      }
    | undefined;

  input(buttons: number, number: number, now: number) {
    const current = this.#current;
    if (!current || !buttons || buttons & ~0xf0 || (buttons & 48) === 48 || (buttons & 192) === 192) return;
    const hero = model(current);
    if (!hero) return;
    const right = Number(!!(buttons & 16)) - Number(!!(buttons & 32));
    const down = Number(!!(buttons & 128)) - Number(!!(buttons & 64));
    const { camera } = hero;
    const from = this.#turn?.shown ?? hero.facing;
    let arc = difference(Math.atan2(right, down) - camera - from);
    if (Math.abs(arc) < TOLERANCE && !this.#turn) return;
    // Reversals turn through north. At either pole the rounded pose
    // doesn't tell us which way the game will turn.
    if (Math.abs(Math.abs(arc) - Math.PI) < TOLERANCE) {
      if (Math.abs(Math.sin(from)) < TOLERANCE) {
        this.#turn = undefined;
        return;
      }
      arc = from > 0 ? Math.PI : -Math.PI;
    }
    this.#turn = { from, shown: from, arc, camera, at: now, number };
    return this.show(current, now);
  }

  show(update: Update, now: number) {
    if (this.#current?.scene.place !== update.scene.place || this.#current.scene.map !== update.scene.map)
      this.#turn = undefined;
    this.#current = update;
    const turn = this.#turn;
    if (!turn) return;
    const hero = model(update);
    // The picture can trail the receipt by five ticks. On a quick reversal
    // the old pose may already face the new direction before either turn.
    if (update.input >= turn.number) turn.answered ??= update.frame;
    if (
      !hero ||
      hero.camera !== turn.camera ||
      now - turn.at > 600 ||
      (turn.answered !== undefined &&
        update.frame - turn.answered >= 5 &&
        (Math.abs(difference(turn.from + turn.arc - hero.facing)) < TOLERANCE ||
          Math.abs(difference(turn.from - hero.facing)) < TOLERANCE))
    ) {
      this.#turn = undefined;
      return;
    }
    const steps = 1 + Math.max(0, Math.floor((now - turn.at) / (2 * FRAME_MS)));
    turn.shown = difference(turn.from + Math.sign(turn.arc) * Math.min(Math.abs(turn.arc), STEP * steps));
    const angle = difference(turn.shown - hero.facing);
    if (Math.abs(angle) >= TOLERANCE) return rotate(this.#models, update, hero, angle);
  }
}
