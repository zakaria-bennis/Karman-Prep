import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cleanPicture } from "./clean-picture";

const still = () =>
  sharp({ create: { width: 40, height: 20, channels: 3, background: { r: 200, g: 40, b: 40 } } });
const PLACE = {
  IFD3: { GPSLatitudeRef: "N", GPSLatitude: "41/1 52/1 0/1" },
  IFD0: { Make: "Madeup" },
};
/** Two frames, one over the other. */
const moving = () =>
  sharp({
    create: {
      width: 40,
      height: 40,
      channels: 3,
      background: { r: 10, g: 90, b: 40 },
      pageHeight: 20,
    },
  } as never).composite([
    {
      input: { create: { width: 40, height: 20, channels: 3, background: { r: 250, g: 0, b: 0 } } },
      top: 20,
      left: 0,
    },
  ]);
const clean = (bytes: Uint8Array) => {
  const out = cleanPicture(new Uint8Array(bytes));
  if (!out.ok) throw new Error(out.why);
  return Buffer.from(out.bytes);
};

describe("a picture kept for a chat", () => {
  it.each(["jpeg", "png", "webp"] as const)(
    "%s: says nothing of where it was taken, and looks the same",
    async (kind) => {
      const taken = await still().withExif(PLACE).toFormat(kind).toBuffer();
      expect((await sharp(taken).metadata()).exif).toBeTruthy();
      const kept = clean(taken);
      const said = await sharp(kept).metadata();
      expect(said.exif).toBeUndefined();
      expect(kept.includes("Madeup")).toBe(false);
      expect(await sharp(kept).raw().toBuffer()).toEqual(await sharp(taken).raw().toBuffer());
    }
  );

  it("a phone's photo stays the right way up", async () => {
    const taken = await still().withExif(PLACE).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const said = await sharp(clean(taken)).metadata();
    expect(said.orientation).toBe(6);
    expect(clean(taken).includes("Madeup")).toBe(false);
  });

  it("a progressive JPEG is whole, and only the picture is kept", async () => {
    const taken = await still().jpeg({ progressive: true }).toBuffer();
    const kept = clean(Buffer.concat([taken, Buffer.from("after the end")]));
    expect(kept.includes("after the end")).toBe(false);
    expect(await sharp(kept).raw().toBuffer()).toEqual(await sharp(taken).raw().toBuffer());
  });

  it("a still GIF is kept, without its notes or what follows its end", async () => {
    const taken = await sharp({
      create: {
        width: 40,
        height: 20,
        channels: 4,
        background: { r: 200, g: 40, b: 40, alpha: 0 },
      },
    })
      .gif()
      .toBuffer();
    const note = Buffer.from([0x21, 0xfe, 6, ...Buffer.from("Madeup"), 0]);
    const head = 13 + 3 * 2 ** ((taken[10] & 7) + 1) * (taken[10] >> 7);
    const noted = Buffer.concat([
      taken.subarray(0, head),
      note,
      taken.subarray(head),
      Buffer.from("after the end"),
    ]);
    const kept = clean(noted);
    expect(kept.includes("Madeup")).toBe(false);
    expect(kept.includes("after the end")).toBe(false);
    expect(kept[kept.length - 1]).toBe(0x3b);
    // the same picture, see-through where it was
    expect(await sharp(kept).ensureAlpha().raw().toBuffer()).toEqual(
      await sharp(taken).ensureAlpha().raw().toBuffer()
    );
    expect((await sharp(kept).metadata()).hasAlpha).toBe(true);
  });

  it.each(["gif", "webp"] as const)("a moving %s is refused", async (kind) => {
    const taken = await moving()
      [kind]({ loop: 0, delay: [100, 100] })
      .toBuffer();
    expect((await sharp(taken, { animated: true }).metadata()).pages).toBe(2);
    expect(cleanPicture(new Uint8Array(taken))).toEqual({ ok: false, why: "moving" });
  });

  it("a moving PNG is refused", async () => {
    const taken = await still().png().toBuffer();
    const acTL = Buffer.from([
      0,
      0,
      0,
      8,
      ...Buffer.from("acTL"),
      0,
      0,
      0,
      2,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]);
    const film = Buffer.concat([taken.subarray(0, 33), acTL, taken.subarray(33)]);
    expect(cleanPicture(new Uint8Array(film))).toEqual({ ok: false, why: "moving" });
  });

  it("a cut or made-up file is refused, never thrown over", () => {
    for (const head of [
      [0xff, 0xd8, 0xff, 0xe0, 0xff],
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9, 9, 1, 1, 1, 1, 0, 0, 0, 0],
      [0x47, 0x49, 0x46, 0x38],
      [0x3c, 0x73, 0x76, 0x67],
    ])
      expect(cleanPicture(new Uint8Array(head))).toEqual({ ok: false, why: "broken" });
  });
});
