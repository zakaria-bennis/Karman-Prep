// The blind test's pictures: ours among real photographs, shuffled, numbered, one size, without a word inside the files.
//   node scripts/dev/place-blind.mjs <folder> <key.json> <set>=<ours>,<photo>,<photo>... [<set>=...]
// Give a judge only <folder>/<set>/. The key says which is ours: keep it outside that folder.
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [folder, keyFile, ...sets] = process.argv.slice(2);
if (!sets.length)
  throw new Error("usage: place-blind.mjs <folder> <key.json> <set>=<ours>,<photo>,...");
const key = {};
for (const set of sets) {
  const [name, list] = set.split("=");
  const files = list.split(",");
  for (let i = files.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [files[i], files[j]] = [files[j], files[i]];
  }
  mkdirSync(`${folder}/${name}`, { recursive: true });
  for (const [i, file] of files.entries())
    await sharp(file)
      .resize(1600, 1200, { fit: "inside" })
      .removeAlpha()
      .jpeg({ quality: 93 })
      .toFile(`${folder}/${name}/${i + 1}.jpg`);
  key[name] = files;
}
writeFileSync(keyFile, JSON.stringify(key, null, 1));
