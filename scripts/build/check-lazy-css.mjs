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
// Run after `npm run cf:build` (CI's Cloudflare build). Prints each tab's manifest entry and fails
// unless all six have one and Rewards and Settings each list a stylesheet.
//
//   node scripts/build/check-lazy-css.mjs

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// the names lazyTabs.tsx exports, in the order it declares them
const TABS = ["Chat", "Schedule", "MistakeLog", "Settings", "Progress", "Rewards"];
const MUST_STYLE = ["Rewards", "Settings"];
const DIST = ".next";
const MANIFEST = join(DIST, "server/app/dashboard/student/page/react-loadable-manifest.json");
const SSR = join(DIST, "server/chunks/ssr");

function fail(message) {
  console.error(`check-lazy-css: ${message}`);
  process.exit(1);
}

if (!existsSync(MANIFEST)) fail(`no ${MANIFEST}; run npm run cf:build first`);
const next = JSON.parse(readFileSync("node_modules/next/package.json", "utf8")).version;
/** @type {Record<string, { id: number, files: string[] }>} */
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
console.log(`check-lazy-css: Next ${next}; ${MANIFEST}: ${Object.keys(manifest).length} entries`);

// the server's copy of lazyTabs.tsx: the module that exports preloadTabs
let body = null;
for (const name of readdirSync(SSR)) {
  if (!name.endsWith(".js")) continue;
  const source = readFileSync(join(SSR, name), "utf8");
  const at = source.indexOf('"preloadTabs",0,');
  if (at < 0) continue;
  const start = source.lastIndexOf('"use strict"', at);
  body = { file: name, text: source.slice(start < 0 ? 0 : start, at) };
  break;
}
if (!body) fail(`no server chunk under ${SSR} exports preloadTabs`);

// each dynamic() call's variable and module, named by the module's export list ("Rewards",0,j)
const calls = [
  ...body.text.matchAll(
    /([\w$]+)=\(0,[\w$]+\.default\)\([^;]*?loadableGenerated:\{modules:\[([^\]]*)\]\}/g
  ),
].map((m) => ({ local: m[1], id: m[2].replace(/["\s]/g, "") }));
const exported = new Map(
  [...body.text.matchAll(/"(\w+)",0,([\w$]+)[,\]]/g)].map((m) => [m[2], m[1]])
);
console.log(`  lazyTabs.tsx on the server: ${body.file}, ${calls.length} dynamic() calls with modules`);
const byTab = new Map(calls.map((call, i) => [exported.get(call.local) ?? TABS[i], call.id]));
if (!TABS.every((tab) => byTab.has(tab)))
  fail(`expected a dynamic() call with loadableGenerated modules for each of ${TABS.join(", ")}`);

const missing = [];
TABS.forEach((tab) => {
  const id = byTab.get(tab);
  const entry = manifest[id];
  const css = (entry?.files ?? []).filter((file) => file.endsWith(".css"));
  console.log(
    `  ./${tab}: module ${id}, ${entry ? `${entry.files.length} files` : "NOT IN MANIFEST"}; css: ${css.join(", ") || "(none)"}`
  );
  if (!entry || (MUST_STYLE.includes(tab) && css.length === 0)) missing.push(tab);
});
if (missing.length) fail(`no stylesheet in the manifest for ${missing.join(", ")}`);
console.log(`check-lazy-css: ${MUST_STYLE.join(" and ")} each list their stylesheet`);
