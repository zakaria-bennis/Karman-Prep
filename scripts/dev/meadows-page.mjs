// The five open-land places on one stand-alone page, live behind sample portal cards, with a button for each.
//   node scripts/dev/meadows-page.mjs <out folder>
// Built from place-page.html, as place-page.mjs does for one place. Publish the folder as a private artifact.
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const PLACES = {
  "flower-meadow": "Flower meadow",
  "green-hills": "Green hills",
  highlands: "Highlands",
  savanna: "Savanna",
  "golden-steppe": "Golden steppe",
};
const [out] = process.argv.slice(2);
if (!out) throw new Error("usage: meadows-page.mjs <out folder>");
mkdirSync(`${out}/places`, { recursive: true });
for (const name of Object.keys(PLACES))
  cpSync(`public/places/${name}`, `${out}/places/${name}`, { recursive: true });
for (const font of ["young-serif-latin-400-normal", "hanken-grotesk-latin-wght-normal"])
  cpSync(`src/app/fonts/web/${font}.woff2`, `${out}/${font}.woff2`);
await build({
  entryPoints: Object.keys(PLACES).map((name) => ({
    in: `src/lib/places/${name}/scene.ts`,
    out: name,
  })),
  bundle: true,
  splitting: true,
  format: "esm",
  outdir: `${out}/scenes`,
  logLevel: "error",
});

let page = readFileSync(new URL("./place-page.html", import.meta.url), "utf8");
const swap = (from, to) => {
  if (!page.includes(from)) throw new Error(`place-page.html no longer has: ${from}`);
  page = page.replaceAll(from, to);
};
swap(
  "PLACE_TITLE: a live, moving landscape drawn in the browser, a draft background",
  "Five live, moving landscapes of open land drawn in the browser (a flower meadow, green hills, highlands, savanna and golden steppe), draft backgrounds"
);
swap("PLACE_TITLE", "Open land: five places");
swap(
  "url(places/PLACE_NAME/still-night.webp) center/cover",
  "var(--night) center/cover, var(--night)"
);
swap("url(places/PLACE_NAME/still-day.webp)", "var(--day), var(--day)");
swap(
  "    </style>",
  `      .choose {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .choose button[aria-pressed="true"] {
        background: var(--ink);
        color: #fff;
      }
      :root:not(.day) .choose button[aria-pressed="true"] {
        color: #151326;
      }
      @media (max-width: 760px) {
        .choose button {
          padding: 0 14px;
          font-size: 15px;
        }
      }
    </style>`
);
swap(
  "    <nav>",
  `    <div class="choose" role="group" aria-label="Which place">
      ${Object.entries(PLACES)
        .map(([name, words]) => `<button data-place="${name}">${words}</button>`)
        .join("\n      ")}
    </div>
    <nav>`
);
swap(
  "        gap: 10px;\n      }",
  "        gap: 10px;\n      }\n      .choose {\n        position: fixed;\n        left: 18px;\n        right: 18px;\n        top: 14px;\n        justify-content: center;\n      }"
);
swap("padding: clamp(28px, 7vh, 80px)", "padding: clamp(150px, 17vh, 170px)");
swap(`      const { load } = await import("./place.js");\n`, "");
swap(
  `      const canvas = document.getElementById("sky");`,
  `      let canvas = document.getElementById("sky");`
);
const from = page.indexOf("      const place = await load(");
const to = page.indexOf("      let budget");
page =
  page.slice(0, from) +
  `      let place;
      let turn = 0;
      const buttons = [...document.querySelectorAll("[data-place]")];
      async function show(name) {
        const mine = ++turn;
        for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.place === name));
        place?.dispose();
        place = undefined;
        const fresh = canvas.cloneNode();
        fresh.style.setProperty("--night", \`url(places/\${name}/still-night.webp)\`);
        fresh.style.setProperty("--day", \`url(places/\${name}/still-day.webp)\`);
        canvas.replaceWith(fresh);
        canvas = fresh;
        const { load } = await import(\`./scenes/\${name}.js\`);
        const soft = new URLSearchParams(location.search).has("soft");
        const next = await load(fresh, small, soft).catch((e) => console.warn(String(e)));
        if (mine !== turn) return next?.dispose();
        place = next;
        if (!place) return;
        size();
        if (still) at(20);
      }
      for (const b of buttons) b.onclick = () => show(b.dataset.place);
` +
  page.slice(to);
swap(
  "      if (place) {\n        size();\n        addEventListener",
  "      {\n        addEventListener"
);
swap(
  "          size();\n          if (still) at(20);\n        });\n        if (still) at(20);\n        else",
  "          if (place) size();\n          if (place && still) at(20);\n        });\n        if (!still)"
);
swap(
  "            requestAnimationFrame(frame);\n",
  "            requestAnimationFrame(frame);\n            if (!place) return;\n"
);
swap("    </script>\n  </body>", `      show("flower-meadow");\n    </script>\n  </body>`);
writeFileSync(`${out}/index.html`, page);
console.log(`${out}/index.html`);
