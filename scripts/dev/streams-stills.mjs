// The stills of a small water, smaller: place-stills.mjs keeps them fine enough for an open night sky, and these have
// little sky. Run it after place-stills.mjs:   node scripts/dev/streams-stills.mjs <name>
import { readFileSync, statSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [name] = process.argv.slice(2);
for (const still of ["day", "day-phone", "night", "night-phone"]) {
  const file = `public/places/${name}/still-${still}.webp`;
  writeFileSync(
    file,
    await sharp(readFileSync(file))
      .webp({ quality: 66, smartSubsample: true, effort: 6 })
      .toBuffer()
  );
  console.log(file, Math.round(statSync(file).size / 1000), "KB");
}
