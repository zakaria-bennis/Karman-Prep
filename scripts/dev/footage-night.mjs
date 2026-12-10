// The dark portals' night picture (founder, 2026-12-09: "Dark mode actually looks like night, and light
// mode is day"). The valley's last frame of the dark film, graded "day for night" as film crews do: the
// colour taken down to a quarter, a moonlight blue, and the sun's glow put out. Nothing is drawn or added:
// it is the same filmed frame, re-lit. Written as its own files, so the portals' resting stage shows exactly
// this picture (no CSS filter), and a cached copy of the old poster is never served in its place.
//
//   node scripts/dev/footage-night.mjs
//
// Writes public/footage/night-desktop.webp and public/footage/night-phone.webp from the last frame of the
// dark film's desktop and phone sets (public/footage/manifest.json says which cut and how many frames). The portals' veil stays a plain gradient in
// components/footage/footage.module.css.
import { readFileSync } from "node:fs";
import sharp from "sharp";

const manifest = JSON.parse(readFileSync("public/footage/manifest.json", "utf8"));
const LAST = String(manifest.dark).padStart(4, "0");

const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const SUN_OUT = 0.45;
// moonlight, per screen shape: the phone's crop is mostly sky and shadowed slope, so it is lit a little
// more, to keep its ridge and sky gradient visible between the portal's cards (the reviewer, 2026-12-09)
const MOON = { desktop: [0.42, 0.5, 0.72], phone: [0.56, 0.64, 0.9] };

for (const shape of ["desktop", "phone"]) {
  const from = `public/footage/${manifest.cut}/dark-${shape}/${LAST}.webp`;
  const { data, info } = await sharp(from)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  // the sun: the brightest spot in the upper part of the frame
  let sx = 0,
    sy = 0,
    sw = 0;
  for (let y = 0; y < H * 0.7; y += 2)
    for (let x = 0; x < W; x += 2) {
      const i = (y * W + x) * 3;
      const l = lum(data[i], data[i + 1], data[i + 2]);
      if (l > 0.5) {
        const w = l ** 4;
        sx += x * w;
        sy += y * w;
        sw += w;
      }
    }
  const sun = sw ? [sx / sw, sy / sw] : [W / 2, H * 0.3];
  const out = Buffer.alloc(data.length);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 3;
      let [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      // colour to a quarter
      const m = 0.3 * r + 0.59 * g + 0.11 * b;
      [r, g, b] = [r * 0.25 + m * 0.75, g * 0.25 + m * 0.75, b * 0.25 + m * 0.75];
      // moonlight: darker, and blue
      [r, g, b] = [r * MOON[shape][0], g * MOON[shape][1], b * MOON[shape][2]];
      // the sun's glow put out
      const d = Math.hypot(x - sun[0], y - sun[1]) / (Math.max(W, H) * 0.55);
      const a = SUN_OUT * Math.max(0, 1 - d) ** 1.5;
      [r, g, b] = [r * (1 - a) + 4 * a, g * (1 - a) + 6 * a, b * (1 - a) + 18 * a];
      out[i] = Math.round(r);
      out[i + 1] = Math.round(g);
      out[i + 2] = Math.round(b);
    }
  const to = `public/footage/night-${shape}.webp`;
  const file = await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .webp({ quality: 80 })
    .toFile(to);
  console.log(`${to}: ${W}x${H}, ${file.size} bytes, sun at ${sun.map(Math.round).join(",")}`);
}
