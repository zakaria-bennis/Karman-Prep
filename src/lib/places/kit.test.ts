// @vitest-environment jsdom
// A landscape's pictures are unpacked away from the page, and nothing of them is kept unpacked once they are on the
// graphics card; a card that was taken away and given back can still ask for them again.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { picture, texture } from "./kit";

const bitmap = { width: 2, height: 2, close: vi.fn() };
const unpack = vi.fn(async (..._: unknown[]) => bitmap);

beforeEach(() => {
  bitmap.close.mockClear();
  unpack.mockClear();
  vi.stubGlobal("createImageBitmap", unpack);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, blob: async () => new Blob(["x"]) }))
  );
  URL.createObjectURL = () => "blob:again";
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

it("unpacks a picture off the page, with its numbers as they are written", async () => {
  expect(await picture("/places/x/depth.webp")).toBe(bitmap);
  expect(unpack.mock.calls[0][1]).toEqual({
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
});

it("gives the memory back once it is on the card, and keeps the file for a card that comes back", async () => {
  const t = texture(await picture("/places/x/day.webp"));
  expect(t.image).toBe(bitmap);
  expect(bitmap.close).not.toHaveBeenCalled();
  t.onUpdate?.(t);
  expect(bitmap.close).toHaveBeenCalledOnce();
  expect((t.image as unknown as HTMLImageElement).src).toBe("blob:again");
  t.dispose();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:again");
});

it("a missing picture is an error, so the still picture stays; a browser that cannot unpack reads it the old way", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false }))
  );
  await expect(picture("/places/x/gone.webp")).rejects.toThrow("missing");
  vi.stubGlobal("createImageBitmap", undefined);
  HTMLImageElement.prototype.decode = async () => {};
  expect(await picture("/places/x/day.webp")).toBeInstanceOf(HTMLImageElement);
});
