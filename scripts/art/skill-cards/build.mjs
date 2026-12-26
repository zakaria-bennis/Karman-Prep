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
  "pictures-math.js",
  "pictures-more.js",
  "pictures-more-math.js",
  "pictures-more-reading.js"
);
const RELIEF = read("edt.js", "relief.js");

// the drawings' own list, read by running them with nothing to draw on
const blank = { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) };
const drawings = runInNewContext(`${RELIEF}\n${PICTURES}\nSKILLS`, {
  document: { createElement: () => ({ ...blank }) },
  Path2D: class {},
});
const cards = Object.entries(drawings).map(([key, { skill, c }]) => ({ key, skill, c: [...c] }));

// a drawing says whose card it is by the skill's id, which never changes; the name and domain engraved on it are read
// from the list, so they are always the ones the site uses (src/lib/skills/ids72.ts)
const list = readFileSync(join(ROOT, "src/lib/skills/ids72.ts"), "utf8");
const skills = [
  ...list.matchAll(
    /id: "([^"]+)",\s*section: "[^"]+",\s*domain:\s*"([^"]+)",\s*name:\s*"([^"]+)"/g
  ),
].map(([, id, domain, name]) => ({ id, domain, name }));
const cardOf = new Map(cards.map((c) => [c.skill, c.key]));
if (cardOf.size !== cards.length) throw new Error("Two drawings are of one skill");
const drawn = skills.filter((s) => cardOf.has(s.id));
const keyOf = Object.fromEntries(drawn.map(({ id }) => [id, cardOf.get(id)]));
const engraved = Object.fromEntries(
  drawn.map(({ id, name, domain }) => [cardOf.get(id), { name, domain }])
);

const small = async (code, format) =>
  (await transform(code, { minify: true, target: "es2020", format, legalComments: "none" })).code;

const worker = `self.document = { createElement: () => new OffscreenCanvas(8, 8) };
${RELIEF}
${PICTURES}
const ENGRAVED = ${JSON.stringify(engraved)};
for (const k in SKILLS) Object.assign(SKILLS[k], ENGRAVED[k]);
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
console.log(`${drawn.length} cards built`);
for (const s of skills) if (!cardOf.has(s.id)) console.log(`  no card is drawn for ${s.name}`);
