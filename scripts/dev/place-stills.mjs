// Takes a place's still pictures: what the portals show until it is drawn, and under Reduce motion
// (src/components/portal/places.css). They are its first moment, in the shapes the site frames it to, so the live
// place appears over them with no change. Run it again after any change to a place.
//   node scripts/dev/place-stills.mjs <name>      (PW_CHROME as in place-look.mjs)
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const [name] = process.argv.slice(2);
if (!name) throw new Error("usage: place-stills.mjs <name>");
const out = mkdtempSync(join(tmpdir(), "stills-"));
for (const [size, end] of [
  ["1920x1200", ""],
  ["584x1264", "-phone"],
]) {
  const look = ["scripts/dev/place-look.mjs", name, out, size, "night,0,0", "day,1,0"];
  execFileSync(process.execPath, look, { stdio: "inherit" });
  for (const light of ["night", "day"]) {
    const to = `public/places/${name}/still-${light}${end}.webp`;
    await sharp(join(out, `${light}.jpg`))
      .webp({ quality: 80, effort: 6 })
      .toFile(to);
    console.log(to, Math.round(statSync(to).size / 1000), "KB");
  }
}
rmSync(out, { recursive: true });
