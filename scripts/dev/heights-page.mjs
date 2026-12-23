// Builds one stand-alone page with all five high places on it, for the founder to try on their own phone and laptop:
// the page of scripts/dev/place-page.html, with a row of buttons to go from place to place.
//   node scripts/dev/heights-page.mjs <out folder>
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const PLACES = {
  "pale-towers": "Pale towers",
  "lone-volcano": "Lone volcano",
  "glacier-valley": "Glacier valley",
  "blue-ridges": "Blue ridges",
  "sharp-peak": "Sharp peak",
};
const out = process.argv[2];
if (!out) throw new Error("usage: heights-page.mjs <out folder>");
mkdirSync(`${out}/places`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
for (const name of Object.keys(PLACES)) {
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
  await build({
    entryPoints: [`src/lib/places/${name}/scene.ts`],
    bundle: true,
    format: "esm",
    outfile: `${out}/${name}.js`,
    logLevel: "error",
  });
}

let page = readFileSync(new URL("./place-page.html", import.meta.url), "utf8");
/** Swaps one piece of the shared page, and says so if that piece is no longer there. */
function swap(old, now) {
  if (!page.includes(old)) throw new Error(`place-page.html no longer has: ${old}`);
  page = page.replace(old, () => now);
}
const first = Object.keys(PLACES)[0];
swap(
  "a live, moving landscape drawn in the browser, a draft background",
  "five live, moving mountain landscapes drawn in the browser, with a button for each, draft backgrounds"
);
swap(
  "      @media (max-width: 760px) {",
  `      #places {
        left: 0;
        right: 0;
        bottom: 78px;
        padding: 4px 18px;
        overflow-x: auto;
        justify-content: safe center;
        scrollbar-width: none;
      }
      #places button {
        flex: none;
      }
      #places [aria-pressed="true"] {
        background: var(--ink);
        color: #151326;
      }
      .day #places [aria-pressed="true"] {
        color: #fff;
      }
      main {
        padding-bottom: 160px;
      }
      @media (max-width: 760px) {`
);
swap(
  "    <nav>",
  `    <nav id="places" aria-label="Places">
${Object.entries(PLACES)
  .map(
    ([name, title]) =>
      `      <button data-place="${name}" aria-pressed="${name === first}">${title}</button>`
  )
  .join("\n")}
    </nav>
    <nav>`
);
swap('const { load } = await import("./place.js");\n', "");
swap(
  'const canvas = document.getElementById("sky");',
  `let canvas = document.getElementById("sky");
      const picks = [...document.querySelectorAll("[data-place]")];
      let name = picks.find((b) => "#" + b.dataset.place === location.hash)?.dataset.place ?? "${first}";
      const backdrop = () => {
        const light = root.classList.contains("day") ? "day" : "night";
        canvas.style.backgroundImage = \`url(places/\${name}/still-\${light}.webp)\`;
        for (const b of picks) b.setAttribute("aria-pressed", String(b.dataset.place === name));
      };
      backdrop();`
);
const start = page.indexOf("const place = await load(");
const end = page.indexOf("let budget =");
if (start < 0 || end < 0) throw new Error("place-page.html loads its place another way now");
page =
  page.slice(0, start) +
  `const soft = new URLSearchParams(location.search).has("soft");
      const open = async () =>
        (await import(\`./\${name}.js\`)).load(canvas, small, soft).catch((e) => console.warn(String(e)));
      let place = await open();
      let turn = 0;
      for (const b of picks)
        b.onclick = async () => {
          if (b.dataset.place === name) return;
          const mine = ++turn;
          name = b.dataset.place;
          b.scrollIntoView({ inline: "center", block: "nearest" });
          place?.dispose();
          place = undefined;
          const fresh = canvas.cloneNode();
          canvas.replaceWith(fresh);
          canvas = fresh;
          backdrop();
          const next = await open();
          if (mine !== turn) return next?.dispose();
          place = next;
          if (!place) return;
          size();
          at(20);
        };
      ` +
  page.slice(end);
swap("const size = () => {", "const size = () => {\n        if (!place) return;");
swap("place.draw({ time: t, day, lean })", "place?.draw({ time: t, day, lean })");
swap(
  'light.textContent = goal ? "Night" : "Day";',
  'light.textContent = goal ? "Night" : "Day";\n        backdrop();'
);
swap("if (now - last < 31) return;", "if (!place || now - last < 31) return;");
writeFileSync(
  `${out}/index.html`,
  page.replaceAll("PLACE_NAME", first).replaceAll("PLACE_TITLE", "Five high places")
);
console.log(`${out}/index.html`);
