import { expect, test } from "bun:test";
import { joint, jointClip } from "./joints.ts";

function sample(words: number[], time: number) {
  const clip = jointClip(new Uint8Array(Uint32Array.from(words).buffer));
  const result = joint();
  const track = clip.tracks[0];
  if (!track) throw Error("No joint track");
  track(result, clip.time(time), joint());
  return result.values;
}

test("whole-frame scale keys keep odd midpoints and wide quarter steps", () => {
  // Five frames, one varying X scale, two keys four frames apart.
  const clip = [
    0x4341004a, 0x10005, 1, 0, 0, 24, 0x3042, 0x80040000, 52, 4096, 4096, 4096, 4096, 13517, 1000000, 13517,
    2000000,
  ];
  expect(sample(clip, 2 * 4096)[12]).toBe(13517);
  expect(sample(clip, 3 * 4096)[15]).toBe(1750000);
});

test("fractional time cannot resample the final rotation of a non-looping clip", () => {
  // The last key has a slightly short row, so normalising it would change it.
  const clip = [0x4341004a, 0x10002, 1, 40, 0, 24, 0x202, 0x10000, 36, 0x80008000, 4095 << 16, 0];
  expect(sample(clip, 8191)).toEqual(sample(clip, 4096));
});
