/**
 * Reads a Nintendo DS ROM: its header, its file tree, and (server only) its
 * program. Reading is synchronous and piecemeal, so a browser worker can back
 * it with the player's file without loading 256 MB.
 */

/** Returns `length` bytes of the ROM from `offset`. */
type ReadRom = (offset: number, length: number) => Uint8Array;

type RomFile = { id: number; start: number; end: number };

export class Rom {
  readonly read: ReadRom;
  readonly gameCode: string;
  readonly header: DataView;
  /** Every file by id, overlays included. */
  readonly files: RomFile[];
  /** File ids by path ("data/map/x.bin"), as the ROM's name table has them. */
  readonly paths: Map<string, number>;

  constructor(read: ReadRom) {
    this.read = read;
    const head = read(0, 0x200);
    this.header = view(head);
    this.gameCode = latin1(head.subarray(0x0c, 0x10));
    const fat = view(read(this.u32(0x48), this.u32(0x4c)));
    this.files = Array.from({ length: fat.byteLength / 8 }, (_, id) => ({
      id,
      start: fat.getUint32(id * 8, true),
      end: fat.getUint32(id * 8 + 4, true),
    }));
    this.paths = readNames(read(this.u32(0x40), this.u32(0x44)));
  }

  u32(offset: number): number {
    return this.header.getUint32(offset, true);
  }

  /** A file's bytes by id or path. */
  file(which: number | string): Uint8Array {
    const id = typeof which === "number" ? which : this.paths.get(which);
    const f = id === undefined ? undefined : this.files[id];
    if (!f) throw new Error(`no such file in the ROM: ${which}`);
    return this.read(f.start, f.end - f.start);
  }
}

export function view(b: Uint8Array): DataView {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

export function latin1(b: Uint8Array): string {
  let s = "";
  for (const c of b) s += String.fromCharCode(c);
  return s;
}

/** The ROM's file name table: directories from 0xf000, files numbered in order. */
function readNames(fnt: Uint8Array): Map<string, number> {
  const v = view(fnt);
  const paths = new Map<string, number>();
  const walk = (dir: number, prefix: string) => {
    let at = v.getUint32((dir & 0xfff) * 8, true);
    let id = v.getUint16((dir & 0xfff) * 8 + 4, true);
    for (;;) {
      const n = v.getUint8(at++);
      if (n === 0) return;
      const name = latin1(fnt.subarray(at, at + (n & 0x7f)));
      at += n & 0x7f;
      if (n & 0x80) {
        walk(v.getUint16(at, true), `${prefix}${name}/`);
        at += 2;
      } else paths.set(prefix + name, id++);
    }
  };
  walk(0xf000, "");
  return paths;
}
