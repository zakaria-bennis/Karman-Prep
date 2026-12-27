// What each page sends before a visitor can use it, with no browser: the server's first byte (middle of five), the
// HTML's size, and the code, styles and preloaded files the HTML names, as they travel (gzip). On a production build
// (`next build`, `next start`). The same list of pages as page-speed.mjs (pages.mjs).
// Usage: node tests/evidence/page-weight.mjs <base url> <output json>
import { writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { PAGES } from "./pages.mjs";

const [base = "http://localhost:3100", out = "page-weight.json"] = process.argv.slice(2);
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
  const named = (pattern) => [...new Set([...html.matchAll(pattern)].map((m) => m[1]))];
  const scripts = named(/<script[^>]+src="(\/_next\/[^"]+)"/g);
  const styles = named(/<link[^>]+rel="stylesheet"[^>]+href="(\/_next\/[^"]+)"/g);
  const preloads = named(/<link[^>]+rel="(?:modulepreload|preload)"[^>]+href="(\/[^"]+)"/g).filter(
    (url) => !scripts.includes(url) && !styles.includes(url)
  );
  const sum = async (urls) => {
    let total = 0;
    for (const url of urls) total += await travels(base + url.replaceAll("&amp;", "&"));
    return total;
  };
  rows.push({
    name,
    path,
    status,
    firstByteMs: Math.round(median(firstByte)),
    htmlKb: +(gzipSync(html).length / 1024).toFixed(1),
    scripts: scripts.length,
    scriptKb: +((await sum(scripts)) / 1024).toFixed(1),
    styleKb: +((await sum(styles)) / 1024).toFixed(1),
    preloads: preloads.length,
    preloadKb: +((await sum(preloads)) / 1024).toFixed(1),
  });
  console.log(JSON.stringify(rows.at(-1)));
}
writeFileSync(out, JSON.stringify(rows, null, 2));
