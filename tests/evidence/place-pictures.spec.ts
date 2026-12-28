// Evidence that a landscape's pictures reach the graphics card unchanged (portal-evidence.yml): each picture is
// given to the card twice, the old way (an <img>, unpacked as the card takes it) and the way lib/places/kit.ts
// does it now (unpacked off the page with createImageBitmap), and every number of every point is read back and
// compared. The biggest difference must be 0. Every picture under public/places and public/valley is the same
// kind of file (plain colour, no transparency, no colour profile: checked 2026-12-27, 673 files), so a place's
// whole set, the clouds', the valley's and a few skies stand for all of them.
import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";

const under = (dir: string, keep = (_: string) => true) =>
  readdirSync(`public/${dir}`)
    .filter((f) => f.endsWith(".webp") && keep(f))
    .map((f) => `/${dir}/${f}`);
const PICTURES = [
  ...under("places/forest-stream"),
  ...under("places/clouds"),
  ...under("valley", (f) => /^(land|open|noise)\./.test(f)),
  ...["arctic-bay", "baobabs", "blue-ridges"].flatMap((p) =>
    under(`places/${p}`, (f) => f.startsWith("sky-"))
  ),
];

test("every picture reaches the graphics card with the same numbers as before", async ({
  page,
}) => {
  test.setTimeout(600_000);
  await page.goto("/robots.txt");
  for (const src of PICTURES) {
    const seen = await page.evaluate(async (src) => {
      const gl = document.createElement("canvas").getContext("webgl2")!;
      const read = (picture: TexImageSource, w: number, h: number) => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        // as three.js sets them for a picture of plain numbers (kit.ts, texture)
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture);
        const fb = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        const out = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
        gl.deleteFramebuffer(fb);
        gl.deleteTexture(t);
        return out;
      };
      const img = new Image();
      img.src = src;
      await img.decode();
      const bitmap = await createImageBitmap(await (await fetch(src)).blob(), {
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      const before = read(img, w, h);
      const after = read(bitmap, w, h);
      let biggest = 0;
      let lit = 0;
      for (let i = 0; i < before.length; i++) {
        biggest = Math.max(biggest, Math.abs(before[i] - after[i]));
        lit += before[i];
      }
      // `lit` shows that a real picture was read, not two empty ones
      return { size: `${w}x${h}`, biggest, lit, same: bitmap.width === w && bitmap.height === h };
    }, src);
    console.log(`picture ${src} ${seen.size}: biggest difference ${seen.biggest}`);
    expect(seen.same, src).toBe(true);
    expect(seen.lit, src).toBeGreaterThan(0);
    expect(seen.biggest, src).toBe(0);
  }
});
