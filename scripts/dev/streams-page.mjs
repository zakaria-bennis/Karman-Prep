// Builds the small waters' one page: all of the family's places, live, behind the sample cards of place-page.html,
// with a row of buttons to go from one to the next. Publish the folder it writes as a private artifact.
//   node scripts/dev/streams-page.mjs <out folder> [place ...]
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const NAMES = {
  "forest-stream": "Forest stream",
  "reed-pond": "Reed pond",
  "waterfall-pool": "Waterfall pool",
  "boulder-creek": "Boulder creek",
  "autumn-brook": "Autumn brook",
};
const [out, ...asked] = process.argv.slice(2);
if (!out) throw new Error("usage: streams-page.mjs <out folder> [place ...]");
const places = asked.length ? asked : Object.keys(NAMES);
mkdirSync(`${out}/places`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
for (const name of places) {
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
  await build({
    entryPoints: [`src/lib/places/${name}/scene.ts`],
    bundle: true,
    format: "esm",
    outfile: `${out}/${name}.js`,
    logLevel: "error",
  });
}

/** Swaps one piece of the shared page; stops if the shared page has changed and the piece is gone. */
let html = readFileSync(new URL("./place-page.html", import.meta.url), "utf8");
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error(`place-page.html no longer has: ${from}`);
  html = html.replace(from, () => to);
};
swap(
  "    <nav>",
  `    <div class="places" role="group" aria-label="Places">
${places.map((p) => `      <button data-place="${p}" aria-pressed="false">${NAMES[p]}</button>`).join("\n")}
    </div>
    <nav>`
);
swap(
  "      :focus-visible {",
  `      .places {
        position: fixed;
        left: 0;
        right: 0;
        top: 0;
        padding: 14px 18px;
        display: flex;
        gap: 8px;
        overflow-x: auto;
      }
      .places button {
        flex: none;
      }
      .places [aria-pressed="true"] {
        background: var(--ink);
        color: #151326;
      }
      .day .places [aria-pressed="true"] {
        color: #fff;
      }
      main {
        padding-top: 100px;
      }
      :focus-visible {`
);
swap('const { load } = await import("./place.js");', "");
swap(
  'const canvas = document.getElementById("sky");',
  'let canvas = document.getElementById("sky");'
);
swap("const place = await load(", "let place = null;\n      const open = async (load) => load(");
swap(
  "      let budget = small",
  `      const buttons = [...document.querySelectorAll("[data-place]")];
      let turn = 0;
      /** Shows one place: its still at once, then the live picture when it is ready. */
      const show = async (name) => {
        const mine = ++turn;
        buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.place === name)));
        if (place) {
          place.dispose();
          // give the drawing back at once: a browser only keeps about sixteen
          canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
        }
        place = null;
        const fresh = canvas.cloneNode();
        canvas.replaceWith(fresh);
        canvas = fresh;
        canvas.style.backgroundImage = \`url(places/\${name}/still-\${goal ? "day" : "night"}.webp)\`;
        canvas.dataset.name = name;
        const made = await open((await import(\`./\${name}.js\`)).load);
        if (mine !== turn) return made?.dispose();
        place = made ?? null;
        if (!place) return;
        size();
        if (still) at(20);
      };
      buttons.forEach((b) => (b.onclick = () => show(b.dataset.place)));
      let budget = small`
);
swap(
  '        light.textContent = goal ? "Night" : "Day";',
  `        light.textContent = goal ? "Night" : "Day";
        canvas.style.backgroundImage = \`url(places/\${canvas.dataset.name}/still-\${goal ? "day" : "night"}.webp)\`;`
);
swap("      const size = () => {", "      const size = () => {\n        if (!place) return;");
swap("const at = (t) => place.draw(", "const at = (t) => place?.draw(");
swap("      if (place) {\n        size();", `      {\n        void show("${places[0]}");`);
writeFileSync(
  `${out}/index.html`,
  html.replaceAll("PLACE_NAME", places[0]).replaceAll("PLACE_TITLE", "Small waters")
);
console.log(`${out}/index.html`);
