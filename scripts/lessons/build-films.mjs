// Writes src/lib/lessons/films.data.json, the list of lesson films the site can show.
//
//   node scripts/lessons/build-films.mjs <finished.json> <out folder>
//
// <finished.json> is an array of { id, video, captions, still }: the skill's ID and the film's three files,
// for films that were watched from start to end. The files are laid in <out folder> under the names they
// have in storage, ready to be copied there; nothing is uploaded here. A name carries a stamp of the film's
// contents, so a film that is made again gets a new address and no browser shows the old one.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const [from, out] = process.argv.slice(2);
if (!from || !out) {
  console.error("usage: node scripts/lessons/build-films.mjs <finished.json> <out folder>");
  process.exit(1);
}
const list = fileURLToPath(new URL("../../src/lib/lessons/films.data.json", import.meta.url));

/** Lays a file down without a second copy where the disk allows it. */
function lay(source, name) {
  const target = path.join(out, name);
  rmSync(target, { force: true });
  try {
    linkSync(source, target);
  } catch {
    copyFileSync(source, target);
  }
}

const secondsOf = (file) =>
  Math.round(
    Number(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "csv=p=0",
        file,
      ])
    )
  );

mkdirSync(out, { recursive: true });
const films = {};
for (const { id, video, captions, still } of JSON.parse(readFileSync(from, "utf8"))) {
  if (films[id]) throw new Error(`two films for ${id}`);
  const hash = createHash("sha256");
  for (const file of [video, captions, still]) hash.update(readFileSync(file));
  const stamp = hash.digest("hex").slice(0, 8);
  const seconds = secondsOf(video);
  if (!(seconds > 60)) throw new Error(`${id}: ${seconds} seconds is not a lesson`);
  films[id] = { stamp, seconds };
  lay(video, `${id}-${stamp}.mp4`);
  lay(captions, `${id}-${stamp}.vtt`);
  lay(still, `${id}-${stamp}.jpg`);
}
const sorted = Object.fromEntries(Object.entries(films).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(list, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${Object.keys(sorted).length} films listed`);
