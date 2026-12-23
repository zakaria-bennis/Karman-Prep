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
    // a scene whose code does not compile draws nothing: never keep that as its picture (the forest, 2026-12-23)
    const { channels } = await sharp(join(out, `${light}.jpg`)).stats();
    if (Math.max(...channels.map((c) => c.stdev)) < 3)
      throw new Error(`${name} drew an empty ${light} picture: read the errors above`);
    const to = `public/places/${name}/still-${light}${end}.webp`;
    await sharp(join(out, `${light}.jpg`))
      .webp({ quality: 90, smartSubsample: true, effort: 6 }) // or a night sky breaks into patches
      .toFile(to);
    console.log(to, Math.round(statSync(to).size / 1000), "KB");
    await behindTheCards(to, light);
  }
}
rmSync(out, { recursive: true });

// The portal's words stand on glass over the middle of the picture. By day that glass must not go murky, by night
// not milky: measured on the lake, whose small gray words read at 4.9 to 1 (2026-12-23).
async function behindTheCards(file, light) {
  const { data, info } = await sharp(file)
    .resize(96, null)
    .blur(1.5)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const linear = (v) => (v / 255 <= 0.04045 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const seen = [];
  for (let y = Math.round(info.height * 0.08); y < info.height * 0.86; y++)
    for (let x = 7; x < 93; x++) {
      const i = (y * info.width + x) * 3;
      seen.push(
        0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2])
      );
    }
  seen.sort((a, b) => a - b);
  const [value, ok, want] =
    light === "day"
      ? [seen[Math.floor(seen.length * 0.05)], (v) => v >= 0.055, "at least 0.055"]
      : [seen[Math.floor(seen.length * 0.95)], (v) => v <= 0.42, "at most 0.42"];
  console.log(
    `  behind the cards: ${light === "day" ? "darkest" : "brightest"} twentieth ${value.toFixed(3)} (${want})${ok(value) ? "" : "  <-- too " + (light === "day" ? "dark: lift the shadows in the middle" : "bright: calm the middle")}`
  );
}
