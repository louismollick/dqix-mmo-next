import { DRAW_BILLBOARD } from "../commands.ts";
import type { ModelRecord } from "../model.ts";
import { MODEL_BOUNDS } from "../picture.ts";
import {
  get,
  type Joint,
  type JointLayer,
  jointClip,
  normalize,
  Pose,
  ROTATION,
  SCALE,
  TRANSLATION,
} from "./joints.ts";
import { Material, materialClip, textureSet } from "./materials.ts";
import { Matrices } from "./matrices.ts";
import { model } from "./model.ts";

type Resolve = (handle: number) => Uint8Array | undefined;
type Mesh = ReturnType<typeof model>["meshes"][number];
type Bind = (material: Material) => void;
type Draw = (mesh: Mesh, matrices: Matrices, material: Material) => void;

// The handle can be rebound after a scene change. Cache by the immutable
// resource behind it, so replaced models and clips can be collected.
function cache<T>(parse: (data: Uint8Array) => T) {
  const values = new WeakMap<Uint8Array, T>();
  return (resolve: Resolve, handle: number) => {
    const data = resolve(handle);
    if (!data) throw Error("Missing model resource");
    let value = values.get(data);
    if (!value) {
      value = parse(data);
      values.set(data, value);
    }
    return value;
  };
}
const read = cache(model),
  joints = cache(jointClip),
  materials = cache(materialClip),
  textures = cache(textureSet);

function length(m: Int32Array, i: number) {
  const x = get(m, i),
    y = get(m, i + 1),
    z = get(m, i + 2);
  return Math.round(Math.sqrt(x * x + y * y + z * z));
}

export class ModelPlayer {
  readonly matrices = new Matrices();
  #pending = new Material();
  #bound = new Material();
  get material() {
    return this.#bound;
  }
  readonly #pose = new Pose();
  readonly #scales: Int32Array[] = [];
  readonly #translation = new Int32Array(12);
  readonly #axis = new Int32Array(3);
  /** Only the reference player records intermediate commands. */
  protected trace:
    | {
        emit(...args: number[]): void;
        matrix(header: number, m: Int32Array | Uint32Array, offset?: number): void;
      }
    | undefined;
  constructor(private readonly resolve: Resolve) {}

  command(words: Uint32Array, at: number) {
    const h = get(words, at);
    if (h === MODEL_BOUNDS) {
      // The bounds test pushes and pops the current position. Its slot
      // remains readable by a later restore, even when the draw was culled.
      this.matrices.store(this.matrices.level & 31);
      this.material.polygon = 0x30c1;
    } else if (h === 0x130) this.material.diffuse = get(words, at + 1);
    else if (h === 0x131) this.material.specular = get(words, at + 1);
    else if (h === 0x129) this.material.polygon = get(words, at + 1);
    else if (h === 0x12a) this.material.texture = get(words, at + 1);
    else if (h === 0x12b) this.material.palette = get(words, at + 1);
    else this.matrices.command(words, at);
  }

  #scale(x: number, y = x, z = x) {
    this.trace?.emit(0x31b, x, y, z);
    this.matrices.scale(x, y, z);
  }
  #joint(base: Joint, index: number, parent: number, rule: number, layers: JointLayer[]) {
    // With hierarchical scale compensation, the local draw uses the
    // blended scale. Children inherit the last contributing layer's scale.
    const prev = index !== parent && rule === 2 ? this.#scales[parent] : undefined;
    this.#scales[index] ??= new Int32Array(7);
    const scale = this.#scales[index];
    const root = index === parent && rule === 2 && layers.length > 1;
    const value = this.#pose.evaluate(
      index,
      base,
      layers,
      prev?.[6] ? prev : undefined,
      root ? scale : undefined,
    );
    const last = this.#pose.last;
    const { channels, values: m } = value;
    const p = this.#pose.inherited;
    const inherited = !!p;
    const local = channels & SCALE;
    scale[6] = inherited ? 1 : last.channels & SCALE;
    if (inherited) {
      this.#scale(get(p, 3), get(p, 4), get(p, 5));
    }
    const t = !!(channels & TRANSLATION),
      r = !!(channels & ROTATION);
    if (inherited && t) {
      for (let i = 0; i < 3; i++) this.#translation[9 + i] = Math.floor((get(m, 9 + i) * get(p, i)) / 4096);
      this.trace?.matrix(0x31c, this.#translation, 9);
      this.matrices.multiply(this.#translation, true, false);
      if (r) this.trace?.matrix(0x91a, m);
    } else if (r) this.trace?.matrix(t ? 0xc19 : 0x91a, m);
    else if (t) this.trace?.matrix(0x31c, m, 9);
    this.matrices.multiply(m, t && !inherited, r);
    if (inherited) this.#scale(get(p, 0), get(p, 1), get(p, 2));
    if (local) this.#scale(get(m, 12), get(m, 13), get(m, 14));
    if (scale[6] && !(root && inherited))
      for (let i = 0; i < 6; i++)
        scale[i] = Math.floor(((inherited && prev ? get(prev, i) : 4096) * get(last.values, 12 + i)) / 4096);
  }

  #billboard(r: ModelRecord, kind: number, refresh: boolean, offset: number) {
    const { position: m, normal } = this.matrices.current;
    const free = kind === 7,
      axis = this.#axis;
    const x = length(m, 0),
      y = length(m, 3),
      z = length(m, 6);
    const upright = !!(m[4] || m[5]);
    const fromDepth = !free && !upright && r.hook !== kind;
    if (fromDepth) {
      // A collapsed Y axis still leaves the depth row to orient the quad.
      axis[0] = get(m, 6);
      axis[1] = get(m, 8);
      axis[2] = -get(m, 7);
      normalize(axis, 0);
    } else if (!free && upright && refresh) {
      axis[0] = get(m, 3);
      axis[1] = get(m, 4);
      axis[2] = get(m, 5);
      normalize(axis, 0);
    }
    const a = free ? 4096 : get(axis, 1),
      b = free ? 0 : get(axis, 2);
    m[0] = 4096;
    m[1] = 0;
    m[2] = 0;
    m[3] = free || fromDepth ? 0 : get(axis, 0);
    m[4] = a;
    m[5] = b;
    m[6] = fromDepth ? get(axis, 0) : 0;
    m[7] = -b;
    m[8] = a;
    if (r.hook === kind) {
      if (free) {
        if (offset && Math.abs(get(m, 11)) >= 4) {
          const slope = Math.round((get(m, 9) * 4096) / get(m, 11));
          const depth = Math.round((offset * z) / 4096);
          m[9] = get(m, 9) + Math.round((slope * depth) / 4096);
        }
        m[0] = x;
        m[4] = y;
        m[8] = z;
      }
      this.trace?.emit(
        0x700 | DRAW_BILLBOARD,
        +free,
        free ? x : get(axis, 0),
        free ? y : a,
        free ? z : b,
        get(m, 9),
        get(m, 10),
        get(m, 11),
      );
      normal.set(m);
    } else {
      this.trace?.emit(0x110, 0, 0x11, 0x15, 0x112, 1, 0x110, 2);
      this.trace?.matrix(0xc17, m);
      normal.set(m);
      this.#scale(x, y, z);
    }
    return !free && upright;
  }
  #bind(r: ModelRecord, index: number, bind?: Bind) {
    const m = this.#pending,
      src = r.materials;
    m.bind(get(read(this.resolve, src.model).materials, index), src);
    for (const c of src.clips) {
      const id = c.tracks[index] ?? 0;
      if ((id & 0x300) !== 0x100) continue;
      const clip = materials(this.resolve, c.handle);
      const frame = Math.min(clip.frames - 1, Math.max(0, c.time >> 12));
      clip.tracks[id & 255]?.(m, frame, c.texture ? textures(this.resolve, c.texture) : undefined);
    }
    if (!(m.polygon & 0x1f0000)) return false;
    // A fully transparent material does not write any registers. A later
    // unbound part must still see the last material that reached the chip.
    this.#pending = this.#bound;
    this.#bound = m;
    bind?.(m);
    return true;
  }

  /** A mesh consumer borrows live state, including all 32 matrix slots, until
   * its callback returns. A bind writes the registers even if no visible
   * mesh follows. A single-part draw without a bind inherits those writes. */
  draw(r: ModelRecord, visit?: Draw, onBind?: Bind) {
    const data = read(this.resolve, r.model);
    if (r.single) {
      const { material, mesh, bind } = r.single;
      if (data.scale !== 4096) this.#scale(data.scale);
      if (!bind || this.#bind(r, material, onBind))
        visit?.(get(data.meshes, mesh), this.matrices, this.material);
      if (data.inverse !== 4096) this.#scale(data.inverse);
      return;
    }
    const source = read(this.resolve, r.joints.model);
    const layers = r.joints.clips.map((c) => ({
      clip: joints(this.resolve, c.handle),
      time: c.time,
      weight: c.weight,
      tracks: c.tracks,
    }));
    this.#axis.set(r.upright);
    let bound = -1,
      visible = true,
      opaque = true,
      refresh = r.refresh;
    // A tracked camera still evaluates joints and their stored matrices.
    const pose = !(r.flags & 2),
      draw = !(r.flags & 6);
    for (const cmd of data.commands) {
      if (!draw && cmd.kind !== 9 && !(pose && cmd.kind === 6)) continue;
      switch (cmd.kind) {
        case 2:
          visible = cmd.visible;
          break;
        case 3:
          if (visible) {
            this.trace?.emit(0x114, cmd.index);
            this.matrices.restore(cmd.index);
          }
          break;
        case 4:
          if (visible || bound !== cmd.index) {
            bound = cmd.index;
            opaque = this.#bind(r, cmd.index, onBind);
          }
          break;
        case 5:
          if (visible && opaque) visit?.(get(data.meshes, cmd.index), this.matrices, this.material);
          break;
        case 6:
        case 7:
        case 8: {
          if (cmd.kind === 6 && r.flags & 8) {
            if (cmd.store >= 0) {
              this.trace?.emit(0x114, cmd.store);
              this.matrices.restore(cmd.store);
            }
            break;
          }
          if (cmd.restore >= 0) {
            this.trace?.emit(0x114, cmd.restore);
            this.matrices.restore(cmd.restore);
          }
          if (cmd.kind === 6) {
            const base = source.joints[cmd.index] ?? get(data.joints, cmd.index);
            this.#joint(base, cmd.index, cmd.parent, data.rule, layers);
          } else {
            if (this.#billboard(r, cmd.kind, refresh || r.hook !== cmd.kind, data.billboardOffset))
              refresh = false;
          }
          if (cmd.store >= 0) {
            this.trace?.emit(0x113, cmd.store);
            this.matrices.store(cmd.store);
          }
          break;
        }
        case 9: {
          this.matrices.skin(cmd.terms);
          this.trace?.emit(0x110, 0, 0x113, 1, 0x15, 0x110, 2);
          this.trace?.matrix(0xc17, this.matrices.current.normal);
          this.trace?.emit(0x110, 1);
          this.trace?.matrix(0xc17, this.matrices.current.position);
          this.trace?.emit(0x110, 0, 0x114, 1, 0x110, 2, 0x113, cmd.index);
          this.matrices.store(cmd.index);
          break;
        }
        case 11:
          this.#scale(cmd.scale);
          break;
      }
    }
  }
}
