/*
 * Packs a small water so that one visit stays light: what a laptop loads (its still, one light's picture, the depth, the
 * sky, the film) is at most 2.6 MB, what a phone loads 1.6. Run it last, after place-stills.mjs:
 *
 *     node scripts/dev/streams-fit.mjs <name>
 *
 * The depth goes first: a step or two in 255 that nobody sees. Then the stills, which show for a moment only. What is left
 * belongs to the pictures. It never packs a file that fits already, so it can be run twice.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const dir = `public/places/${process.argv[2]}`;
const size = (f) => (existsSync(`${dir}/${f}`) ? statSync(`${dir}/${f}`).size : 0);
const KB = 1000;

/** The best quality at which a picture is no larger than `most`. */
async function fit(file, most) {
  if (size(file) <= most) return;
  const from = readFileSync(`${dir}/${file}`);
  const pack = (quality) =>
    sharp(from).webp({ quality, smartSubsample: true, effort: 6 }).toBuffer();
  let [low, high] = [40, 95];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((await pack(middle)).length <= most) low = middle;
    else high = middle;
  }
  writeFileSync(`${dir}/${file}`, await pack(low));
  console.log(file, "quality", low, Math.round(size(file) / KB), "KB");
}

if (size("depth.webp") > 600 * KB) {
  const from = readFileSync(`${dir}/depth.webp`);
  const packed = await sharp(from).webp({ nearLossless: true, quality: 40, effort: 6 }).toBuffer();
  if (packed.length < 0.95 * from.length) writeFileSync(`${dir}/depth.webp`, packed);
}
for (const [screen, whole, still, most] of [
  ["", 2600 * KB, 600 * KB, 950 * KB],
  ["-phone", 1600 * KB, 190 * KB, 500 * KB],
]) {
  for (const light of ["day", "night"]) {
    const image = `${light}${screen ? "-small" : ""}.webp`;
    const first = `still-${light}${screen}.webp`;
    await fit(first, still);
    const others = [
      first,
      "depth.webp",
      "noise.webp",
      `water-${light}.mp4`,
      `sky-${light}.webp`,
      `sky-${light}-base.webp`,
    ];
    const rest = others.reduce((sum, f) => sum + size(f), 0);
    await fit(image, Math.min(most, whole - 10 * KB - rest));
    const visit = rest + size(image);
    console.log(
      `${screen ? "phone " : "laptop"} ${light}: one visit ${(visit / 1e6).toFixed(2)} MB`,
      visit > whole ? "  <-- too heavy" : ""
    );
  }
}
