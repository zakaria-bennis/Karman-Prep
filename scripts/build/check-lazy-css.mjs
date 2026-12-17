// The student portal's lazy tabs bring their own stylesheets into the server's page (2026-12-09).
//
// Rewards and Settings are drawn by the server, but their code loads on its own (lazyTabs.tsx). In a
// production build Next puts such a tab's CSS in the page as <link rel="stylesheet"> while it renders
// on the server (PreloadChunks, next/dist/shared/lib/lazy-dynamic/preload-chunks.js), for the modules
// the build wrote into the dynamic() call (`loadableGenerated: { modules: [id] }`), whose files it
// lists in the route's react-loadable-manifest.json. The build writes them only when the import() is
// inside the dynamic() call. The build live on 2026-12-09 (main 5c661ca71) had none for the six tabs,
// which were passed in as variables, so Rewards and Settings arrived unstyled until their scripts ran.
//
// A tab whose styles the page already loads gets no stylesheet of its own: Turbopack leaves out CSS
// the page's own (eager) stylesheets carry. Settings is one: settings.module.css also comes with
// Upgrade and the lesson, so it is checked for in the page's stylesheets instead.
//
// Run after `npm run cf:build` (CI's Cloudflare build). Prints each tab's manifest entry and fails
// unless all six have one and Rewards and Settings each have their styles in the server's page.
//
//   node scripts/build/check-lazy-css.mjs
//
// It reads Turbopack's minified output (Next 16.5.1), so a Next or Turbopack upgrade can turn it red
// with no fault in the portal. Then open the chunk it names, find how the new build writes a
// dynamic() call's modules and its exports, and fix the two patterns below; keep the check.
// It runs in CI only, never in the deploy build.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { eagerFiles } from "./turbopack-output.mjs";

// the names lazyTabs.tsx exports
const TABS = ["Chat", "Schedule", "MistakeLog", "Settings", "Progress", "Rewards"];
const MUST_STYLE = ["Rewards", "Settings"];
// a rule of each tab's own stylesheet, to find it among the page's eager stylesheets
const OWN_RULE = {
  Rewards: null,
  Settings: /grid-template-columns:\s*minmax\(280px,\s*340px\)\s*minmax\(0,\s*560px\)/,
};
const DIST = ".next";
const MANIFEST = join(DIST, "server/app/dashboard/student/page/react-loadable-manifest.json");
const SSR = join(DIST, "server/chunks/ssr");
const ROUTE = "/dashboard/student/page";
const CLIENT_MANIFEST = join(DIST, `server/app${ROUTE}_client-reference-manifest.js`);

function fail(message) {
  console.error(`check-lazy-css: ${message}`);
  process.exit(1);
}

if (!existsSync(MANIFEST)) fail(`no ${MANIFEST}; run npm run cf:build first`);
const next = JSON.parse(readFileSync("node_modules/next/package.json", "utf8")).version;
/** @type {Record<string, { id: number, files: string[] }>} */
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
console.log(`check-lazy-css: Next ${next}; ${MANIFEST}: ${Object.keys(manifest).length} entries`);

// the server's copy of lazyTabs.tsx: the chunk whose source map lists it. Next 16.5.1 shortens the
// names a server chunk exports ("Rewards" is written as a letter), so each dynamic() call is named
// by its place in the source, read through the chunk's source map, never by its order in the chunk.
const LAZY_TABS = "src/app/dashboard/student/_portal/lazyTabs.tsx";
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Base64 VLQ, as source maps write each mapping segment. */
function vlq(segment) {
  const out = [];
  let value = 0;
  let shift = 0;
  for (const ch of segment) {
    const digit = B64.indexOf(ch);
    value += (digit & 31) << shift;
    if (digit & 32) shift += 5;
    else {
      out.push(value & 1 ? -(value >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  return out;
}

/** Every mapped position of a source map (plain or in sections): generated line and column, source, original line. */
function positions(map) {
  const sections = map.sections ?? [{ offset: { line: 0, column: 0 }, map }];
  const out = [];
  for (const { offset, map: m } of sections) {
    let source = 0;
    let line = 0;
    let column = 0;
    m.mappings.split(";").forEach((row, i) => {
      let genColumn = 0;
      for (const segment of row.split(",")) {
        if (!segment) continue;
        const [g, s, l, c] = vlq(segment);
        genColumn += g;
        if (s === undefined) continue;
        source += s;
        line += l;
        column += c;
        out.push({
          line: offset.line + i,
          column: (i === 0 ? offset.column : 0) + genColumn,
          source: m.sources[source],
          sourceLine: line,
        });
      }
    });
  }
  return out;
}

let body = null;
for (const name of readdirSync(SSR)) {
  if (!name.endsWith(".js") || !existsSync(join(SSR, `${name}.map`))) continue;
  const map = JSON.parse(readFileSync(join(SSR, `${name}.map`), "utf8"));
  const all = positions(map);
  if (!all.some((p) => p.source?.endsWith(LAZY_TABS))) continue;
  body = { file: name, text: readFileSync(join(SSR, name), "utf8"), positions: all };
  break;
}
if (!body) fail(`no server chunk under ${SSR} has ${LAZY_TABS} in its source map`);

// the tab each line of lazyTabs.tsx declares
const declared = new Map(
  readFileSync(LAZY_TABS, "utf8")
    .split("\n")
    .map((line, i) => [i, /^export const (\w+) = dynamic\(/.exec(line)?.[1]])
    .filter(([, tab]) => tab)
);
const lines = body.text.split("\n");
// each dynamic() call with its module, named by the source line its variable comes from
const calls = [];
lines.forEach((text, line) => {
  for (const m of text.matchAll(
    /([\w$]+)=\(0,[\w$]+\.default\)\([^;]*?loadableGenerated:\{modules:\[([^\]]*)\]\}/g
  )) {
    const at = body.positions
      .filter((p) => p.line === line && p.column <= m.index && p.source?.endsWith(LAZY_TABS))
      .sort((a, b) => b.column - a.column)[0];
    calls.push({ tab: at ? declared.get(at.sourceLine) : undefined, id: m[2].replace(/["\s]/g, "") });
  }
});
console.log(`  lazyTabs.tsx on the server: ${body.file}, ${calls.length} dynamic() calls with modules`);
const unnamed = calls.filter((call) => !call.tab);
if (unnamed.length) fail(`${unnamed.length} dynamic() call(s) not traced to a tab of ${LAZY_TABS}: read ${body.file}`);
const byTab = new Map(calls.map((call) => [call.tab, call.id]));
if (!TABS.every((tab) => byTab.has(tab)))
  fail(`expected a dynamic() call with loadableGenerated modules for each of ${TABS.join(", ")}`);

// the page's own stylesheets, which every first paint of the route loads
const eagerCss = eagerFiles(readFileSync(CLIENT_MANIFEST, "utf8"), ROUTE).filter((f) =>
  f.endsWith(".css")
);
const inEager = (rule) =>
  eagerCss.find((file) => rule.test(readFileSync(join(DIST, file), "utf8"))) ?? null;
console.log(`  the page's own stylesheets: ${eagerCss.length}`);

const missing = [];
TABS.forEach((tab) => {
  const id = byTab.get(tab);
  const entry = manifest[id];
  const css = (entry?.files ?? []).filter((file) => file.endsWith(".css"));
  console.log(
    `  ./${tab}: module ${id}, ${entry ? `${entry.files.length} files` : "NOT IN MANIFEST"}; css: ${css.join(", ") || "(none)"}`
  );
  if (!entry) return missing.push(tab);
  if (!MUST_STYLE.includes(tab) || css.length) return;
  const found = OWN_RULE[tab] ? inEager(OWN_RULE[tab]) : null;
  if (found) console.log(`    no stylesheet of its own: its styles are in the page's ${found}`);
  else missing.push(tab);
});
if (missing.length) fail(`no stylesheet in the server's page for ${missing.join(", ")}`);
console.log(`check-lazy-css: ${MUST_STYLE.join(" and ")} have their styles in the server's page`);
