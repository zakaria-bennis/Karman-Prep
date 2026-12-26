// Builds the skill cards' engine: public/skill-cards/engine.js (an ES module, createCards) and worker.js, with the
// fonts the worker draws with. Run with `npm run cards:build`.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { transform } from "esbuild";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../../..");
const OUT = join(ROOT, "public/skill-cards");
mkdirSync(OUT, { recursive: true });
const read = (...names) => names.map((n) => readFileSync(join(HERE, n), "utf8")).join("\n");

const PICTURES = read(
  "pictures-first.js",
  "pictures-reading.js",
  "pictures-grammar-algebra.js",
  "pictures-math.js"
);
const RELIEF = read("edt.js", "relief.js");

// a few pictures were first named in short; the card carries the skill's full name
const FULL = {
  "Completing an argument": "Inferences: completing an argument",
  "Meaning of a word": "Words in context: meaning of a word",
  Transitions: "Transitions: addition",
};
// the drawings' own list, read by running them with nothing to draw on
const blank = { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) };
const drawings = runInNewContext(`${RELIEF}\n${PICTURES}\nSKILLS`, {
  document: { createElement: () => ({ ...blank }) },
  Path2D: class {},
});
const cards = Object.entries(drawings).map(([key, { name, c }]) => ({
  key,
  name: FULL[name] ?? name,
  c: [...c],
}));

// each of the 72 skills has exactly one card (src/lib/skills/ids72.ts)
const ids = readFileSync(join(ROOT, "src/lib/skills/ids72.ts"), "utf8");
const skills = [...ids.matchAll(/id: "([^"]+)",[\s\S]*?name:\s*"([^"]+)"/g)].map((m) => ({
  id: m[1],
  name: m[2],
}));
const keyOf = Object.fromEntries(
  skills.map(({ id, name }) => {
    const card = cards.find((c) => c.name === name);
    if (!card) throw new Error(`No card is drawn for "${name}"`);
    return [id, card.key];
  })
);
if (skills.length !== 72 || new Set(Object.values(keyOf)).size !== 72)
  throw new Error(`Expected 72 skills with a card each, found ${skills.length}`);

const small = async (code, format) =>
  (await transform(code, { minify: true, target: "es2020", format, legalComments: "none" })).code;

const worker = `self.document = { createElement: () => new OffscreenCanvas(8, 8) };
${RELIEF}
${PICTURES}
const FULL = ${JSON.stringify(FULL)};
for (const k in SKILLS) SKILLS[k].name = FULL[SKILLS[k].name] || SKILLS[k].name;
${read("lines.js", "letters.js", "worker.js")}`;

const engine = `export function createCards(canvas, options) {
const base = options.base;
const gl = canvas.getContext("webgl2", { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: "high-performance" });
if (!gl) throw new Error("No WebGL 2");
gl.getExtension("EXT_color_buffer_float");
gl.getExtension("OES_texture_float_linear");
const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
const W = 1040, H = 1456;
const KEYS = ${JSON.stringify(keyOf)};
const SKILLS = ${JSON.stringify(Object.fromEntries(cards.map((c) => [c.key, { c: c.c }])))};
${read("shader.js", "draw.js", "name.js", "change.js", "stage.js")}
}`;

writeFileSync(join(OUT, "worker.js"), await small(worker, "iife"));
writeFileSync(join(OUT, "engine.js"), await small(engine, "esm"));
for (const font of ["hanken.woff2", "stix-i.woff2"])
  copyFileSync(join(HERE, font), join(OUT, font));
// the name under a card is cut in the portal's own serif (src/components/portal/fonts.ts)
copyFileSync(
  join(ROOT, "src/app/fonts/web/young-serif-latin-400-normal.woff2"),
  join(OUT, "young-serif.woff2")
);
console.log(`${skills.length} cards built`);
