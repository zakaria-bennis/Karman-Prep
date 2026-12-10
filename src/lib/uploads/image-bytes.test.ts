import { describe, expect, it } from "vitest";
import { bytesAreType, imageTypeOf } from "./image-bytes";

const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13];
const jpeg = [0xff, 0xd8, 0xff, 0xe0, 0, 16];
const gif = [...Buffer.from("GIF89a")];
const webp = [...Buffer.from("RIFF"), 1, 2, 3, 4, ...Buffer.from("WEBPVP8 ")];

describe("imageTypeOf", () => {
  it.each([
    [png, "image/png"],
    [jpeg, "image/jpeg"],
    [gif, "image/gif"],
    [webp, "image/webp"],
  ])("knows %#", (bytes, type) => {
    expect(imageTypeOf(new Uint8Array(bytes))).toBe(type);
  });

  it.each([
    ["an HTML page", [...Buffer.from("<html><script>")]],
    ["an SVG", [...Buffer.from("<svg xmlns=")]],
    [
      "a RIFF file that is not WebP (a WAV)",
      [...Buffer.from("RIFF"), 1, 2, 3, 4, ...Buffer.from("WAVE")],
    ],
    ["nothing", []],
  ])("refuses %s", (_name, bytes) => {
    expect(imageTypeOf(new Uint8Array(bytes))).toBeNull();
  });
});

describe("bytesAreType", () => {
  it("takes an image that is what it claims, and refuses one dressed as another", () => {
    expect(bytesAreType(new Uint8Array(png), "image/png")).toBe(true);
    expect(bytesAreType(new Uint8Array(png).buffer, "image/png")).toBe(true);
    expect(bytesAreType(new Uint8Array(png), "image/jpeg")).toBe(false);
    expect(bytesAreType(new Uint8Array([...Buffer.from("<html>")]), "image/png")).toBe(false);
  });
});
