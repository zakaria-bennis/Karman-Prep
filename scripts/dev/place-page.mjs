// Builds a stand-alone page of a live place, moving, behind sample portal cards, for the founder to try on his
// own phone and laptop. Publish the folder it writes as a private artifact (index.html is the page).
//   node scripts/dev/place-page.mjs <name> <out folder> "<Title>"
// It needs public/places/<name>/still-night.webp and still-day.webp: what shows until the place is drawn.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const [name, out, title] = process.argv.slice(2);
if (!title) throw new Error('usage: place-page.mjs <name> <out> "<Title>"');
mkdirSync(`${out}/places`, { recursive: true });
cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
await build({
  entryPoints: [`src/lib/places/${name}/scene.ts`],
  bundle: true,
  format: "esm",
  outfile: `${out}/place.js`,
  logLevel: "error",
});
writeFileSync(
  `${out}/index.html`,
  readFileSync(new URL("./place-page.html", import.meta.url), "utf8")
    .replaceAll("PLACE_NAME", name)
    .replaceAll("PLACE_TITLE", title)
);
console.log(`${out}/index.html`);
