import { MODEL } from "@dqix/wire/model";
import { ModelResources } from "@dqix/wire/model/drawing";

/** Single-part model with one material and one packed mesh. */
export function meshModel(mesh: Uint32Array, texture = 0) {
  const bytes = new Uint8Array(176 + mesh.byteLength);
  const words = new Uint32Array(bytes.buffer);
  words.set([bytes.length, 72, 80, 144]);
  words.set([4096, 4096], 7);
  bytes[22] = 3;
  bytes[72] = 1;
  function item(at: number, offset: number) {
    words.set([256, 8 << 16, 4, offset], at / 4);
  }
  item(84, 20);
  words[30] = texture;
  item(144, 16);
  words.set([8, 16, mesh.byteLength], 41);
  words.set(mesh, 44);
  function part(colour = 0, polygon = 0x1f00c0) {
    const defaults = [colour, 0, polygon];
    // biome-ignore format: one line per record section
    const fields = [
      7, 0, 0,
      0, 0, 0, 0, 0,
      7, 0, 7, ...defaults, 0,
      7, 1, 0, 0, 0, bytes.length, 0,
    ];
    return [MODEL | (fields.length << 8), ...fields];
  }
  const loader = new ModelResources({ model: () => bytes.slice() });
  function picture(...commands: number[]) {
    const drawing = Uint32Array.from(commands);
    return { drawing, models: loader.resolve(drawing) };
  }
  return { part, picture };
}
