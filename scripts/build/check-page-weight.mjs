// Fails the build when a page's first load gets heavier: the code, the styles and the preloaded fonts that a browser
// must fetch before the page answers, as they travel (gzip). A slow phone carries about 200 KB a second, so 20 KB more
// on a page is a tenth of a second more before it answers, and nobody sees it happen in a review.
//
// Run after `npm run cf:build` or `next build`:
//
//   node scripts/build/check-page-weight.mjs            compare with page-weight.json
//   node scripts/build/check-page-weight.mjs --write    take today's weights as the new ones
//
// A page over its weight by more than GROWTH fails. First look for what came along that the first screen does not
// need (src/lib/perf/first-load.test.ts names the usual ones). If the weight is right, run it with --write and say in
// the pull request what the page got for it. When pages get lighter, --write too, so the gain is kept.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { eagerFiles } from "./turbopack-output.mjs";

/** How much heavier a page may get before this fails: a part of its weight, and never less than `least` KB, so that
 *  the same code cut into other files does not fail it. */
export const GROWTH = { part: 0.03, least: { js: 5, css: 3, fonts: 1 } };
const KINDS = { js: /\.js$/, css: /\.css$/, fonts: /\.woff2?$/ };

/** What is heavier than it was. `now` and `was`: { route: { js, css, fonts } } in KB. */
export function heavier(now, was) {
  const found = [];
  for (const [route, weights] of Object.entries(now)) {
    if (!was[route]) {
      found.push(`${route} is new: run this with --write to take its weight`);
      continue;
    }
    for (const kind of Object.keys(KINDS)) {
      const old = was[route][kind];
      const allowed = Math.max(old * GROWTH.part, GROWTH.least[kind]);
      if (weights[kind] > old + allowed)
        found.push(`${route}: ${kind} ${weights[kind]} KB, was ${old} KB`);
    }
  }
  return found;
}

/** Every page's first load in the build at `dist`, in KB. The places only a developer opens are left out. */
export function weigh(dist) {
  const read = (path) => readFileSync(join(dist, path), "utf8");
  const sizes = new Map();
  const size = (file) => {
    if (!sizes.has(file)) {
      // next/font names a font by its address, and the build keeps it under static/media
      const path = join(dist, file);
      const travels = /\.woff2?$/.test(file) ? (b) => b.length : (b) => gzipSync(b).length;
      sizes.set(file, existsSync(path) ? travels(readFileSync(path)) : 0);
    }
    return sizes.get(file);
  };
  const shared = JSON.parse(read("build-manifest.json")).rootMainFiles;
  const weights = {};
  for (const [entry, file] of Object.entries(JSON.parse(read("server/app-paths-manifest.json")))) {
    if (!entry.endsWith("/page") || entry.startsWith("/dev/") || entry.startsWith("/_")) continue;
    const base = file.replace(/\.js$/, "");
    const manifest = `server/${base}_client-reference-manifest.js`;
    if (!existsSync(join(dist, manifest))) continue;
    const fontList = `server/${base}/next-font-manifest.json`;
    const fonts = existsSync(join(dist, fontList)) ? JSON.parse(read(fontList)).app : {};
    const files = new Set([
      ...shared,
      ...eagerFiles(read(manifest), entry),
      ...Object.values(fonts).flat(),
    ]);
    const kb = (kind) =>
      Math.round([...files].filter((f) => kind.test(f)).reduce((sum, f) => sum + size(f), 0) / 1024);
    weights[entry.replace(/\/\([^)]+\)/g, "").replace(/\/page$/, "") || "/"] = {
      js: kb(KINDS.js),
      css: kb(KINDS.css),
      fonts: kb(KINDS.fonts),
    };
  }
  return Object.fromEntries(Object.entries(weights).sort(([a], [b]) => a.localeCompare(b, "en")));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const kept = join(dirname(fileURLToPath(import.meta.url)), "page-weight.json");
  const dist = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? ".next";
  const now = weigh(dist);
  const pages = Object.keys(now).length;
  if (pages < 50) {
    console.error(`check-page-weight: only ${pages} pages found in ${dist}; run npm run cf:build first`);
    process.exit(1);
  }
  if (process.argv.includes("--write")) {
    const lines = Object.entries(now).map(
      ([route, { js, css, fonts }]) =>
        `  ${JSON.stringify(route)}: { "js": ${js}, "css": ${css}, "fonts": ${fonts} }`
    );
    writeFileSync(kept, `{\n${lines.join(",\n")}\n}\n`);
    console.log(`check-page-weight: ${pages} pages written to ${kept}`);
  } else {
    const found = heavier(now, JSON.parse(readFileSync(kept, "utf8")));
    for (const line of found) console.error(`  ${line}`);
    if (found.length) {
      console.error(`check-page-weight: ${found.length} heavier. What to do is at the top of this script.`);
      process.exit(1);
    }
    console.log(`check-page-weight: ${pages} pages, none heavier`);
  }
}
