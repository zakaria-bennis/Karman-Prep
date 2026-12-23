// Builds one stand-alone page with all five deserts on it, live behind sample portal cards, with a button for each:
// scripts/dev/place-page.mjs for a whole family. Publish the folder it writes as a private artifact.
//   node scripts/dev/deserts-page.mjs <out folder>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const PLACES = {
  dunes: "Dunes",
  "red-buttes": "Red buttes",
  "white-sands": "White sands",
  "desert-bloom": "Desert bloom",
  "red-arches": "Red arch",
};
const [out] = process.argv.slice(2);
if (!out) throw new Error("usage: deserts-page.mjs <out folder>");
mkdirSync(`${out}/places`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
for (const name of Object.keys(PLACES)) {
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
  await build({
    entryPoints: [`src/lib/places/${name}/scene.ts`],
    bundle: true,
    minify: true,
    format: "esm",
    outfile: `${out}/${name}.js`,
    logLevel: "error",
  });
}

const [first] = Object.keys(PLACES);
let page = readFileSync(new URL("./place-page.html", import.meta.url), "utf8")
  .replaceAll("PLACE_NAME", first)
  .replaceAll("PLACE_TITLE", "Five deserts");
const swap = (from, to) => {
  if (!page.includes(from)) throw new Error(`place-page.html no longer has: ${from}`);
  page = page.replace(from, () => to);
};
swap(
  "Five deserts: a live, moving landscape drawn in the browser, a draft background",
  "Five deserts: live, moving landscapes drawn in the browser (dunes, red buttes, white sands, a desert in bloom, a red rock arch), draft backgrounds"
);
swap(
  "shown behind sample glass cards with a button",
  "shown one at a time behind sample glass cards, with a button for each and one"
);
swap(
  "</style>",
  `#places { left: 18px; right: auto; flex-wrap: wrap; max-width: calc(100% - 36px); }
      #places [aria-pressed="true"] { background: var(--ink); color: #151326; }
      .day #places [aria-pressed="true"] { color: #fff; }
      @media (max-width: 1100px) { #places { bottom: 78px; } #places button { padding: 0 14px; } main { padding-bottom: 250px; } }
    </style>`
);
swap(
  "<nav>",
  `<nav id="places" aria-label="Places">${Object.entries(PLACES)
    .map(
      ([name, word]) =>
        `<button data-place="${name}" aria-pressed="${name === first}">${word}</button>`
    )
    .join("")}</nav>
    <nav>`
);
swap('const { load } = await import("./place.js");', "");
swap(
  'const canvas = document.getElementById("sky");',
  'let canvas = document.getElementById("sky");'
);
swap(
  "const place = await load(",
  "let place = await (await import(`./${first}.js`)).load(".replace("${first}", first)
);
swap(
  "if (place) {\n        size();",
  `for (const button of document.querySelectorAll("[data-place]"))
        button.onclick = async () => {
          const name = button.dataset.place;
          document.querySelectorAll("[data-place]").forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
          const next = canvas.cloneNode();
          for (const l of ["night", "day"]) next.style.setProperty("--" + l, \`url(places/\${name}/still-\${l}.webp)\`);
          next.className = "chosen";
          const { load } = await import(\`./\${name}.js\`);
          const got = await load(next, small, new URLSearchParams(location.search).has("soft")).catch(() => null);
          if (button.getAttribute("aria-pressed") !== "true") return got?.dispose();
          const old = place;
          canvas.replaceWith(next);
          canvas = next;
          place = got ?? { size() {}, draw() {}, dispose() {} };
          size();
          at(20);
          old?.dispose();
        };
      if (place) {
        size();`
);
swap(
  ".day #sky {",
  "#sky.chosen { background-image: var(--night); }\n      .day #sky.chosen { background-image: var(--day); }\n      .day #sky:not(.chosen) {"
);
writeFileSync(`${out}/index.html`, page);
console.log(`${out}/index.html`);
