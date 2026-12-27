// Turns the Blender pictures into the ones the Library loads. node scripts/art/library/webp.mjs <folder of pictures>
import { copyFileSync, mkdirSync } from "node:fs";
import sharp from "sharp";

const from = process.argv[2];
const to = "public/library";
if (!from) throw new Error("Which folder are the pictures in?");
mkdirSync(to, { recursive: true });
const make = (name, out, width, quality, flat = false) => {
  let picture = sharp(`${from}/${name}.png`).resize({ width });
  if (flat) picture = picture.flatten({ background: "#000" });
  return picture.webp({ quality, alphaQuality: 90, effort: 6 }).toFile(`${to}/${out}.webp`);
};
await Promise.all([
  make("moon", "observatory-moon", 1800, 84),
  make("lamp", "observatory-lamp", 1800, 80, true),
  ...["left", "right"].flatMap((side) => {
    copyFileSync(`${from}/book-${side}.bin`, `${to}/book-${side}.bin`);
    return [
      make(`book-page-${side}`, `book-page-${side}`, 512, 90),
      make(`book-body-${side}`, `book-body-${side}`, 1024, 86),
    ];
  }),
]);
