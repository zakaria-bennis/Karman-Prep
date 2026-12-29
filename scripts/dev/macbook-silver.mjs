// The silver MacBook the site shows by day (public/site/tutors/macbook-day.webp), made from the black one it shows
// at night (macbook-night.webp, a render of a real model: CREDITS.md beside them). Only the metal is recolored, the
// lid's thin rim and the base: the render's own light and shade, on silver's range. The glass, its border, the notch,
// the hinge and the feet stay as they are. Usage: node scripts/dev/macbook-silver.mjs
import sharp from "sharp";

const DIR = "public/site/tutors";
const { data, info } = await sharp(`${DIR}/macbook-night.webp`)
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

/** Where things are in the picture, in its own pixels: the base's metal, and inside the lid's rim. */
const BASE = { top: 1275, bottom: 1345 };
const RIM = { left: 62, right: 1937, glassEnds: 1228 };
/** How much light there is on the metal, 0 to 255, to the same place on silver. */
const silver = (light) => 96 + 142 * Math.min(1, light / 150) ** 0.55;

for (let y = 0; y < info.height; y++)
  for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    if (!data[i + 3]) continue;
    const light = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const inLid = y < BASE.top && (y < RIM.glassEnds || x < RIM.left || x > RIM.right);
    // the rim is far lighter than the glass's border beside it, so its light says where it is
    const metal = inLid
      ? Math.min(1, Math.max(0, (light - 38) / 20))
      : y >= BASE.top && y < BASE.bottom
        ? y === BASE.top
          ? 0.5
          : 1
        : 0;
    if (!metal) continue;
    const to = silver(light);
    for (const [c, tint] of [-1, 0, 3].entries())
      data[i + c] = Math.round(data[i + c] * (1 - metal) + (to + tint) * metal);
  }

const { size } = await sharp(data, { raw: info })
  .webp({ quality: 82, alphaQuality: 90, effort: 6 })
  .toFile(`${DIR}/macbook-day.webp`);
console.log(`${DIR}/macbook-day.webp`, `${Math.round(size / 1024)} KB`);
