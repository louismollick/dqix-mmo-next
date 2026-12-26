import { get } from "./joints.ts";

const identity = [4096, 0, 0, 0, 4096, 0, 0, 0, 4096, 0, 0, 0];
function pair() {
  return { position: new Int32Array(identity), normal: new Int32Array(identity) };
}
function copy(to: ReturnType<typeof pair>, from: ReturnType<typeof pair>) {
  to.position.set(from.position);
  to.normal.set(from.normal);
}

// DS matrices use row vectors. Round the sum, not its individual products.
function product(a: ArrayLike<number>, b: Int32Array, i: number, j: number) {
  const x = get(a, i),
    y = get(a, i + 1),
    z = get(a, i + 2);
  return (
    Math.floor((x * get(b, j) + y * get(b, j + 3) + z * get(b, j + 6)) / 4096) + (i === 9 ? get(b, j + 9) : 0)
  );
}

type Matrix = Int32Array | Uint32Array;

export class Matrices {
  readonly current = pair();
  readonly slots = Array.from({ length: 32 }, pair);
  readonly #operand = new Int32Array(12);
  readonly #scratch = new Int32Array(12);
  mode = 2;
  level = 0;

  /** Import the DS's 4x4 position and direction matrices as affine rows. */
  load(state: Int32Array) {
    this.mode = get(state, 0);
    this.level = get(state, 3 + 68 * 16 + 1);
    function load(m: Int32Array, at: number) {
      for (let i = 0; i < 12; i++) m[i] = get(state, at + i + Math.floor(i / 3));
    }
    load(this.current.position, 19);
    load(this.current.normal, 35);
    for (let i = 0; i < 32; i++) {
      const s = get(this.slots, i);
      load(s.position, 67 + i * 16);
      load(s.normal, 67 + (32 + i) * 16);
    }
  }

  store(index: number) {
    copy(get(this.slots, index), this.current);
  }
  restore(index: number) {
    copy(this.current, get(this.slots, index));
  }
  scale(x: number, y = x, z = x) {
    const m = this.current.position;
    for (let i = 0; i < 9; i++) m[i] = Math.floor((get(m, i) * (i < 3 ? x : i < 6 ? y : z)) / 4096);
  }

  multiply(a: Matrix, translation: boolean, rotation: boolean) {
    const { position, normal } = this.current;
    const tmp = this.#scratch;
    if (translation) for (let j = 0; j < 3; j++) position[9 + j] = product(a, position, 9, j);
    if (!rotation) return;
    for (let i = 0; i < 9; i++) {
      const row = i - (i % 3);
      tmp[i] = product(a, position, row, i % 3);
    }
    for (let i = 0; i < 9; i++) position[i] = get(tmp, i);
    if (this.mode === 2) {
      for (let i = 0; i < 9; i++) tmp[i] = product(a, normal, i - (i % 3), i % 3);
      for (let i = 0; i < 9; i++) normal[i] = get(tmp, i);
    }
  }

  skin(terms: readonly { slot: number; position: Int32Array; normal: Int32Array; weight: number }[]) {
    const { position, normal } = this.current;
    position.fill(0);
    normal.fill(0);
    for (const term of terms) {
      const joint = get(this.slots, term.slot);
      for (let i = 0; i < 12; i++) {
        const j = i % 3,
          row = i - j;
        const p = product(term.position, joint.position, row, j);
        position[i] = get(position, i) + Math.floor((p * term.weight) / 256);
        if (i < 9) {
          const n = product(term.normal, joint.normal, row, j);
          normal[i] = get(normal, i) + Math.floor((n * term.weight) / 256);
        }
      }
    }
  }

  /** Ordinary placement commands between MODEL records, including equipment
   * attached to a slot left by the preceding draw. */
  command(words: Uint32Array, at: number) {
    const op = get(words, at) & 255;
    if (op === 0x10) {
      this.mode = get(words, at + 1);
      return;
    }
    if (this.mode !== 1 && this.mode !== 2) return;
    const n = (words[at + 1] ?? 0) | 0;
    const { position, normal } = this.current;
    switch (op) {
      case 0x11:
        this.store(this.level & 31);
        this.level = (this.level + 1) & 63;
        break;
      case 0x12:
        this.level = (this.level - n) & 63;
        this.restore(this.level & 31);
        break;
      case 0x13:
        this.store(n & 31);
        break;
      case 0x14:
        this.restore(n & 31);
        break;
      case 0x15:
        position.set(identity);
        if (this.mode === 2) normal.set(identity);
        break;
      case 0x16:
      case 0x17:
      case 0x18:
      case 0x19:
      case 0x1a: {
        const a = this.#operand;
        for (let i = 0; i < (op === 0x1a ? 9 : 12); i++)
          a[i] = get(words, at + 1 + i + (op === 0x16 || op === 0x18 ? Math.floor(i / 3) : 0));
        if (op <= 0x17) {
          position.set(a);
          if (this.mode === 2) normal.set(a);
        } else this.multiply(a, op !== 0x1a, true);
        break;
      }
      case 0x1b:
        this.scale(n, get(words, at + 2) | 0, get(words, at + 3) | 0);
        break;
      case 0x1c: {
        const m = this.#scratch;
        m[9] = n;
        m[10] = get(words, at + 2);
        m[11] = get(words, at + 3);
        this.multiply(m, true, false);
        break;
      }
    }
  }
}
