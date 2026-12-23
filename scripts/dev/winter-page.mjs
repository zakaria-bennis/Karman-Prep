// Builds one stand-alone page with all five winter places, moving, behind sample portal cards: place-page.html
// with buttons to go from place to place. Publish the folder it writes as a private artifact.
//   node scripts/dev/winter-page.mjs <out folder>        (open it with ?soft where there is no graphics card)
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const PLACES = [
  ["frozen-lake", "Frozen lake"],
  ["snowfield", "Snowfield"],
  ["winter-valley", "Winter valley"],
  ["arctic-bay", "Arctic bay"],
  ["frost-meadow", "Frost meadow"],
];
const [out] = process.argv.slice(2);
if (!out) throw new Error("usage: winter-page.mjs <out folder>");
mkdirSync(`${out}/places`, { recursive: true });
for (const [name] of PLACES)
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
await build({
  stdin: {
    contents: PLACES.map(
      ([name], i) => `export { load as p${i} } from "./src/lib/places/${name}/scene";`
    ).join("\n"),
    resolveDir: process.cwd(),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  outfile: `${out}/place.js`,
  logLevel: "error",
});

let page = readFileSync(new URL("./place-page.html", import.meta.url), "utf8");
const swap = (from, to) => {
  if (!page.includes(from)) throw new Error(`place-page.html has changed: ${from}`);
  page = page.replaceAll(from, to);
};
// which place: its name after #, so that a link can point at one
swap("url(places/PLACE_NAME/still-night.webp)", "var(--night)");
swap("url(places/PLACE_NAME/still-day.webp)", "var(--day)");
swap("PLACE_TITLE", "Five winter places");
swap("a live, moving landscape", "five live, moving winter landscapes");
swap(
  "      nav {",
  `      #places { display: flex; flex-wrap: wrap; gap: 10px; }
      #places a {
        display: inline-flex; align-items: center; min-height: 48px; padding: 0 18px; border-radius: 99px;
        border: 1px solid var(--line); background: var(--glass); color: var(--ink); text-decoration: none;
        font-weight: 600; font-size: 16px; -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px);
      }
      #places a[aria-current] { background: var(--ink); color: #1c2233; }
      .day #places a[aria-current] { color: #fff; }
      nav {`
);
// Kartverket's data asks for its name wherever it is shown (CC BY 4.0)
swap(
  "    </main>",
  '<p id="credit">Arctic bay: terrain data © Kartverket, CC BY 4.0.</p>\n    </main>'
);
swap(
  "      nav {",
  `      #credit { justify-self: start; margin: 0; padding: 6px 14px; border-radius: 99px; background: var(--glass); font-size: 14px; }
      nav {`
);
swap(
  "<main>",
  `<main>
      <div id="places">${PLACES.map(([name, title]) => `<a href="#${name}">${title}</a>`).join("")}</div>`
);
swap(
  `const { load } = await import("./place.js");`,
  `const names = ${JSON.stringify(PLACES.map(([name]) => name))};
      const which = Math.max(0, names.indexOf(location.hash.slice(1)));
      const links = [...document.querySelectorAll("#places a")];
      links[which].setAttribute("aria-current", "page");
      addEventListener("hashchange", () => location.reload());
      for (const l of ["night", "day"])
        document.documentElement.style.setProperty("--" + l, \`url(places/\${names[which]}/still-\${l}.webp)\`);
      const load = (await import("./place.js"))["p" + which];`
);
writeFileSync(`${out}/index.html`, page);
console.log(`${out}/index.html`);
