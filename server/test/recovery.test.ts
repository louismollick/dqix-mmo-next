import { expect, test } from "bun:test";
import { ArtReader } from "@dqix/wire/art";
import { type Picture, REGIONS } from "@dqix/wire/picture";
import { Decoder, Encoder } from "@dqix/wire/stream";
import { Accounts, openDatabase } from "../src/accounts.ts";
import { loadProgram } from "../src/console.ts";
import type { Socket } from "../src/main.ts";
import { Online } from "../src/online.ts";

const { DQIX_ROM = "" } = process.env;

test.skipIf(!DQIX_ROM)("an unknown palette is omitted, retried and never sent as bytes", () => {
  const program = loadProgram(DQIX_ROM);
  const memory = REGIONS.map(([, size]) => new Uint8Array(size));
  const picture: Picture = {
    memory,
    drawing: new Uint32Array(0),
    scene: { place: 0, map: "", overlays: [] },
    movie: null,
  };
  const palette = memory[5];
  if (!palette) throw new Error("Missing palette");
  const decoder = new Decoder(new ArtReader(program.rom));
  let misses = 0;
  const encoder = new Encoder(program.art, () => {
    misses++;
  });
  const baseline = new Encoder(program.art).background(picture).slice();
  const unknown = Uint8Array.from({ length: 64 }, (_, i) => (i * 37 + 7) % 251);
  palette.set(unknown);
  expect(() => new Encoder(program.art).background(picture)).toThrow("Unclassified art");
  const packet = encoder.background(picture);
  expect(Buffer.compare(packet, baseline)).toBe(0);
  expect(decoder.decode(packet).memory).toHaveLength(0);
  expect(misses).toBe(1);
  palette.fill(17);
  const updated = decoder.decode(encoder.background(picture));
  expect(updated.memory[0]?.data).toEqual(palette);
  palette.set(unknown);
  for (let i = 0; i < 3; i++) expect(decoder.decode(encoder.background(picture)).memory).toHaveLength(0);
  expect(misses).toBe(4);
  palette.fill(23);
  expect(decoder.decode(encoder.background(picture)).memory[0]?.data).toEqual(palette);
  expect(misses).toBe(4);
});

test("admission reserves every offline seat and permits takeovers at the limit", () => {
  const accounts = new Accounts(openDatabase(":memory:"));
  try {
    const sockets = new Map<string, Socket>();
    expect(() => new Online(sockets, accounts, 9)).toThrow("seats");
    expect(() => new Online(sockets, accounts, 3)).toThrow("seats");
    const online = new Online(sockets, accounts, 4);
    const db = accounts.db;
    for (let i = 0; i < 4; i++) {
      const account = accounts.provision();
      const id = String(i);
      db.query("INSERT INTO heroes (id,account,updated) VALUES(?,?,0)").run(id, account.id);
      db.query("INSERT INTO games VALUES (?, 'test',0,0,'')").run(id);
      if (!i) db.query("INSERT INTO visits VALUES('0',?,0)").run(new Uint8Array());
      db.query("INSERT INTO seats VALUES (?,'0',?,NULL)").run(id, i);
    }
    sockets.set("1", {} as Socket);
    expect(online.admits("outside")).toBe(false);
    expect(online.admits("0")).toBe(true);
    expect(online.admits("1")).toBe(true);
    sockets.clear();
    sockets.set("outside", {} as Socket);
    expect(online.admits("2")).toBe(false);
    sockets.clear();
    expect(online.admits("2")).toBe(true);
  } finally {
    accounts.db.close();
  }
});
