// What each page sends before a visitor can use it, with no browser: the server's first byte (middle of five), the
// HTML's size, and the code, styles and preloaded files the HTML names, as they travel (gzip). On a production build
// (`next build`, `next start`). The same list of pages as page-speed.mjs (pages.mjs). Left out, as a browser of today
// leaves them out: code marked for old browsers only (nomodule), and all but the largest of the pictures offered
// for one screen or another (a preload with `media`: one of them matches).
// Usage: node tests/evidence/page-weight.mjs <base url> <output json> [side]
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { PAGES } from "./pages.mjs";

const [base = "http://localhost:3100", out = "page-weight.json", side = "after"] =
  process.argv.slice(2);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const sizes = new Map();

/** A file's size as it travels. */
async function travels(url) {
  if (!sizes.has(url)) {
    const got = await fetch(url);
    sizes.set(url, got.ok ? gzipSync(Buffer.from(await got.arrayBuffer())).length : 0);
  }
  return sizes.get(url);
}

const rows = [];
for (const { name, path, as } of PAGES) {
  const headers = { "cf-ipcountry": "US", ...(as ? { cookie: `kp-dev-as=${as}` } : {}) };
  const firstByte = [];
  let html = "";
  let status = 0;
  for (let i = 0; i < 6; i++) {
    const at = performance.now();
    const got = await fetch(base + path, { headers, redirect: "manual" });
    const reader = got.body.getReader();
    const first = await reader.read();
    const ms = performance.now() - at;
    const parts = [first.value ?? new Uint8Array()];
    for (let next = await reader.read(); !next.done; next = await reader.read())
      parts.push(next.value);
    // the first visit warms the server's own caches and is left out
    if (i > 0) firstByte.push(ms);
    html = Buffer.concat(parts).toString();
    status = got.status;
  }
  const tags = (name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
  const at = (tag, attr) => tag.match(new RegExp(`\\b${attr}="([^"]*)"`))?.[1] ?? "";
  const own = (url) => url.startsWith("/") && !url.startsWith("//");
  const unique = (urls) => [...new Set(urls)];
  const scripts = unique(
    tags("script")
      .filter((tag) => !/\bnomodule\b/i.test(tag))
      .map((tag) => at(tag, "src"))
      .filter(own)
  );
  const links = tags("link");
  const styles = unique(
    links.filter((tag) => at(tag, "rel") === "stylesheet").map((tag) => at(tag, "href"))
  ).filter(own);
  const early = links.filter(
    (tag) => /^(modulepreload|preload)$/.test(at(tag, "rel")) && own(at(tag, "href"))
  );
  const preloads = unique(
    early.filter((tag) => !at(tag, "media")).map((tag) => at(tag, "href"))
  ).filter((url) => !scripts.includes(url) && !styles.includes(url));
  const sum = async (urls) => {
    let total = 0;
    for (const url of urls) total += await travels(base + url.replaceAll("&amp;", "&"));
    return total;
  };
  // of the pictures offered for one screen or another, the largest
  let either = 0;
  for (const url of unique(early.filter((tag) => at(tag, "media")).map((tag) => at(tag, "href"))))
    either = Math.max(either, await travels(base + url));
  rows.push({
    side,
    name,
    path,
    status,
    firstByteMs: Math.round(median(firstByte)),
    htmlKb: +(gzipSync(html).length / 1024).toFixed(1),
    scripts: scripts.length,
    // files named under two addresses (the same path, another query): a browser fetches each of them twice
    twice: scripts.length - new Set(scripts.map((url) => url.split("?")[0])).size,
    scriptKb: +((await sum(scripts)) / 1024).toFixed(1),
    styleKb: +((await sum(styles)) / 1024).toFixed(1),
    preloads: preloads.length + (either ? 1 : 0),
    preloadKb: +(((await sum(preloads)) + either) / 1024).toFixed(1),
  });
  console.log(`weight ${JSON.stringify(rows.at(-1))}`);
}
writeFileSync(out, JSON.stringify(rows, null, 2));
// The build and the server that shows it must carry one stamp (KP_BUILD_ID), as on the Worker. With two, a page
// drawn per visit names its code twice, and every time measured on it is too high.
const twice = rows.filter((row) => row.twice > 0);
if (twice.length) {
  console.error(
    `${twice.length} pages name the same file under two addresses (${twice[0].name}: ${twice[0].twice}). ` +
      "Set KP_BUILD_ID for the build and for the server."
  );
  process.exit(1);
}
