// Draws the writing room behind the Contact page and saves its pictures in public/site/contact, and where the letters,
// the window and the lamp are in them in src/components/site/company/contact-room.json. No server is needed.
//
//     node scripts/site/contact-room/make.mjs [wide,tablet,phone] [--draft folder]
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { PLANS } from "./plans.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../../..");
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright");
const [names = "wide,tablet,phone"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const draft = process.argv.includes("--draft") && process.argv[process.argv.indexOf("--draft") + 1];
const OUT = draft || join(ROOT, "public/site/contact");
const PLACES = draft
  ? join(draft, "places.json")
  : join(ROOT, "src/components/site/company/contact-room.json");
const TYPES = { ".webp": "image/webp", ".bin": "application/octet-stream" };
mkdirSync(OUT, { recursive: true });

const bundle = async (contents, options) =>
  (
    await build({
      stdin: { contents, resolveDir: HERE, loader: "tsx" },
      bundle: true,
      write: false,
      jsx: "automatic",
      alias: { "@": join(ROOT, "src") },
      logLevel: "warning",
      ...options,
    })
  ).outputFiles[0].text;

/** Karman, as the site draws him. */
async function fox() {
  const code = await bundle(
    `import { renderToStaticMarkup } from "react-dom/server"; import { Fox } from "@/components/portal/Fox";
     export const svg = renderToStaticMarkup(<Fox size={960} />);`,
    { platform: "node", format: "cjs" }
  );
  const module = { exports: {} };
  new Function("module", "exports", "require", code)(
    module,
    module.exports,
    createRequire(import.meta.url)
  );
  const svg = module.exports.svg.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const save = (name, url, quality) => {
  const raw = join(tmpdir(), `contact-room-${process.pid}.png`);
  writeFileSync(raw, Buffer.from(url.split(",")[1], "base64"));
  execFileSync("cwebp", [
    "-quiet",
    "-m",
    "6",
    "-q",
    String(quality),
    "-alpha_q",
    "80",
    raw,
    "-o",
    join(OUT, name),
  ]);
};

const [scene, face] = await Promise.all([
  bundle(`import "./scene.mjs";`, { format: "iife" }),
  fox(),
]);
const browser = await chromium.launch({ args: ["--use-angle=metal", "--ignore-gpu-blocklist"] });
const places = existsSync(PLACES) ? JSON.parse(readFileSync(PLACES, "utf8")) : {};
for (const name of names.split(",")) {
  const plan = PLANS[name];
  const page = await browser.newPage();
  page.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 900)));
  page.on("pageerror", (e) => console.log(String(e).slice(0, 600)));
  await page.route("http://room.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({ contentType: "text/html; charset=utf-8", body: "<canvas></canvas>" });
    const file = join(ROOT, "public", path);
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ contentType: TYPES[extname(path)], body: readFileSync(file) });
  });
  await page.goto("http://room.test/");
  await page.addScriptTag({ content: scene });
  await page.evaluate(([f, p]) => window.boot(f, p), [face, plan]);
  const [w, h] = [plan.pixels, Math.round(plan.pixels / plan.view.aspect)];
  for (const mode of ["day", "night"])
    save(
      `room-${name}-${mode}.webp`,
      await page.evaluate(([m, x, y]) => window.shot(m, x, y), [mode, w, h]),
      plan.quality
    );
  save(
    `glass-${name}.webp`,
    await page.evaluate(([x, y]) => window.glass(x, y), [w >> 1, h >> 1]),
    60
  );
  const round = (v) => (Array.isArray(v) ? v.map(round) : Math.round(v * 1e4) / 1e4);
  const found = await page.evaluate(() => window.places());
  places[name] = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, round(v)]));
  if (name === "wide")
    for (const mode of ["day", "night"])
      save(`letters-${mode}.webp`, await page.evaluate((m) => window.post(m, 300), mode), 80);
  await page.close();
  console.log(name, w, h);
}
await browser.close();
writeFileSync(PLACES, `${JSON.stringify(places, null, 2)}\n`);
