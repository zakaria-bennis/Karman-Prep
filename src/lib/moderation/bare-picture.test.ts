import { describe, expect, it } from "vitest";
import { bareOf } from "./bare-picture";

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const has = (b: Uint8Array, s: string) => Buffer.from(b).includes(s);
const seg = (kind: number, body: number[]) => [
  0xff,
  kind,
  (body.length + 2) >> 8,
  (body.length + 2) & 255,
  ...body,
];
// a camera's notes: turned (6), then words that stand for a place
const exif = (turn: number) => [
  ...ascii("Exif"),
  0,
  0,
  ...ascii("MM"),
  0,
  42,
  0,
  0,
  0,
  8,
  0,
  1,
  0x01,
  0x12,
  0,
  3,
  0,
  0,
  0,
  1,
  0,
  turn,
  0,
  0,
  0,
  0,
  0,
  0,
  ...ascii("GPS 29.76 -95.36"),
];
const jpeg = (turn: number) =>
  new Uint8Array([
    0xff,
    0xd8,
    ...seg(0xe0, ascii("JFIF")),
    ...seg(0xe1, exif(turn)),
    ...seg(0xfe, ascii("by Maya")),
    ...seg(0xdb, [1, 2, 3]),
    ...seg(0xda, [9]),
    7,
    7,
    7,
    0xff,
    0xd9,
  ]);
const chunk = (name: string, body: number[]) => [
  0,
  0,
  0,
  body.length,
  ...ascii(name),
  ...body,
  0,
  0,
  0,
  0,
];

describe("a chat picture, before the AI sees it", () => {
  it("loses where it was taken and keeps which way up it goes", () => {
    const out = bareOf(jpeg(6));
    expect(has(out, "GPS")).toBe(false);
    expect(has(out, "Maya")).toBe(false);
    expect(has(out, "JFIF")).toBe(true);
    const at = Buffer.from(out).indexOf("Exif");
    expect(out[at + 6 + 8 + 2 + 9]).toBe(6);
    expect([...out.slice(-5)]).toEqual([7, 7, 7, 0xff, 0xd9]);
    expect(has(bareOf(jpeg(1)), "Exif")).toBe(false);
  });
  it("loses the words in a PNG and the notes in a WebP", () => {
    const head = [0x89, ...ascii("PNG"), 13, 10, 26, 10];
    const png = [
      ...head,
      ...chunk("IHDR", [1]),
      ...chunk("tEXt", ascii("Maya")),
      ...chunk("IEND", []),
    ];
    expect([...bareOf(new Uint8Array(png))]).toEqual([
      ...head,
      ...chunk("IHDR", [1]),
      ...chunk("IEND", []),
    ]);
    const part = (n: string, b: number[]) => [...ascii(n), b.length, 0, 0, 0, ...b];
    const body = [...ascii("WEBP"), ...part("VP8X", [0x0c, 0]), ...part("EXIF", ascii("Maya"))];
    const out = bareOf(new Uint8Array([...ascii("RIFF"), body.length, 0, 0, 0, ...body]));
    expect(has(out, "Maya")).toBe(false);
    expect(out[4]).toBe(out.length - 8);
    expect(out[20]).toBe(0);
  });
  it("gives back what it cannot read, so it is still checked", () => {
    const odd = new Uint8Array([0xff, 0xd8, 1, 2, 3, 4, 5, 6]);
    expect(bareOf(odd)).toEqual(odd);
    expect(bareOf(new Uint8Array())).toEqual(new Uint8Array());
  });
});
