/*
 * Draw figure_specs to PNGs with the quiz engine's own code (orchestrator, 2026-12-02: the render
 * check). Each spec goes through parseFigureSpecs, buildScene and FigureView (tables through
 * TableView is not covered: tables are text-showable and skip this step), is printed to static SVG
 * with the figure CSS, and is screenshotted by playwright on a light page (dark ink on white), the same
 * way for ours and for reals. Writes <out>/<key>.png and <out>/manifest.json ({ key, png, sha256,
 * width, height, error }). No question text is read or written.
 *
 *   node --require ./scripts/generator/css-hook.cjs --import tsx scripts/generator/render-figures.tsx <specs.jsonl> <out-dir>
 *   specs.jsonl lines: { "key": "...", "spec": <figure_spec> }
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { chromium } from "playwright";
import FigureView from "@/components/learn/figures/FigureView";
import { boxForWidth, buildScene } from "@/lib/figures/engine/index";
import { parseFigureSpecs } from "@/lib/figures/engine/spec";

const [input, out] = process.argv.slice(2);
if (!input || !out) throw new Error("usage: render-figures.tsx <specs.jsonl> <out-dir>");
mkdirSync(out, { recursive: true });
const items = readFileSync(input, "utf8")
  .split("\n")
  .filter(Boolean)
  .map((l) => JSON.parse(l) as { key: string; spec: unknown });

const css = readFileSync(
  join(process.cwd(), "src/components/learn/figures/figure-roles.css"),
  "utf8"
);
const theme = `:root{--k-ivory:28 28 30;--k-taupe:92 92 96;--k-math:30 90 200;--k-surface:255 255 255;--k-night:255 255 255}
body{margin:0;background:#fff;font-family:Georgia,serif}.fig{width:640px;padding:16px;background:#fff}`;

async function main() {
  // FIGURE_CHROMIUM: a local headless browser when playwright's own build is not installed
  const browser = await chromium.launch(
    process.env.FIGURE_CHROMIUM ? { executablePath: process.env.FIGURE_CHROMIUM } : {}
  );
  const page = await browser.newPage({
    viewport: { width: 680, height: 800 },
    deviceScaleFactor: 2,
  });
  const manifest: Record<string, unknown>[] = [];
  for (const it of items) {
    const parsed = parseFigureSpecs(it.spec);
    if (!parsed.ok) {
      manifest.push({ key: it.key, error: `parse: ${parsed.errors.join("; ").slice(0, 200)}` });
      continue;
    }
    const drawn = parsed.specs.filter((s) => s.type !== "table");
    if (!drawn.length) {
      manifest.push({ key: it.key, error: "table only: not drawn here" });
      continue;
    }
    let svg = "";
    try {
      svg = drawn
        .map((s) => renderToStaticMarkup(<FigureView scene={buildScene(s, boxForWidth(s, 640))} />))
        .join("");
    } catch (e) {
      manifest.push({ key: it.key, error: `draw: ${String(e).slice(0, 200)}` });
      continue;
    }
    await page.setContent(
      `<!doctype html><html><head><style>${css}${theme}</style></head><body><div class="fig">${svg}</div></body></html>`
    );
    const el = await page.$(".fig");
    const buf = await el!.screenshot();
    const png = join(out, `${it.key}.png`);
    writeFileSync(png, buf);
    const box = await el!.boundingBox();
    manifest.push({
      key: it.key,
      png,
      sha256: createHash("sha256").update(buf).digest("hex"),
      width: box?.width,
      height: box?.height,
    });
  }
  await browser.close();
  writeFileSync(join(out, "manifest.json"), JSON.stringify(manifest, null, 1));
  console.log(
    `rendered ${manifest.filter((m) => m.png).length} of ${items.length}; ${join(out, "manifest.json")}`
  );
}
main();
