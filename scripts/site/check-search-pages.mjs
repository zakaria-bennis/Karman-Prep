#!/usr/bin/env node
// Reads the site the way a search engine does, from its sitemap, and says for each page: is it found, can it be
// listed, its title and description, its own address, its languages, and which pages a visitor can press to reach
// it. Sends nothing anywhere. Run it on the live site after a deploy, or on a local copy:
//   node scripts/site/check-search-pages.mjs [--base http://127.0.0.1:3000] [--only /sat] [--json out.json]
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const SITE = "https://karmanprep.com";
const ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };
const text = (s) => s.replace(/&(#?\w+);/g, (all, name) => ENTITY[name] ?? all).trim();
const attr = (tag, name) => {
  const found = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"));
  return found ? text(found[1]) : null;
};
/** An address on our own site as a path, or null for one elsewhere. */
export function pathOf(href, from = "/") {
  const url = new URL(href, SITE + from);
  return /^https?:$/.test(url.protocol) && url.origin === SITE ? url.pathname : null;
}

/** What one page tells a search engine. */
export function readPage(html, at) {
  const tags = (name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
  const meta = (key) =>
    tags("meta").find((t) => attr(t, "name") === key || attr(t, "property") === key);
  const content = (key) => (meta(key) ? attr(meta(key), "content") : null);
  const links = tags("link");
  const rel = (name) => links.filter((t) => attr(t, "rel") === name);
  const languages = {};
  for (const t of rel("alternate")) {
    const lang = attr(t, "hreflang");
    if (lang) languages[lang] = pathOf(attr(t, "href"), at);
  }
  const canonical = rel("canonical").map((t) => pathOf(attr(t, "href"), at));
  return {
    title: text(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? ""),
    description: content("description") ?? "",
    robots: content("robots") ?? "",
    canonical,
    languages,
    lang: attr(tags("html")[0] ?? "", "lang"),
    headings: tags("h1").length,
    picture: content("og:image"),
    links: [
      ...new Set(
        tags("a")
          .map((t) => attr(t, "href"))
          .filter((href) => href && !href.startsWith("#"))
          .map((href) => pathOf(href, at))
          .filter(Boolean)
      ),
    ],
  };
}

/** What is wrong with a page, in words. `pages` holds every page read, by path. */
export function faults(at, pages) {
  const page = pages[at];
  if (page.status !== 200) return [`answers ${page.status}`];
  const wrong = [];
  if (/noindex/i.test(page.robots + page.header)) wrong.push("asks not to be listed");
  if (page.canonical.length !== 1 || page.canonical[0] !== at)
    wrong.push(`its own address is given as ${page.canonical.join(", ") || "nothing"}`);
  if (!page.title) wrong.push("no title");
  if (!page.description) wrong.push("no description");
  for (const key of ["title", "description"]) {
    const same = Object.keys(pages).filter(
      (p) => p !== at && page[key] && pages[p][key] === page[key]
    );
    if (same.length) wrong.push(`same ${key} as ${same.join(", ")}`);
  }
  if (page.headings !== 1) wrong.push(`${page.headings} main headings`);
  if (!page.picture) wrong.push("no picture for a shared link");
  const languages = Object.entries(page.languages);
  if (languages.length && !languages.some(([, to]) => to === at))
    wrong.push("its languages leave itself out");
  for (const [lang, to] of languages) {
    if (!pages[to]) wrong.push(`its ${lang} version ${to} is not in the sitemap`);
    else if (JSON.stringify(pages[to].languages) !== JSON.stringify(page.languages))
      wrong.push(`its ${lang} version ${to} names other languages`);
  }
  if (!page.from.length) wrong.push("no page links to it");
  return wrong;
}

async function main() {
  const flag = (name) => {
    const i = process.argv.indexOf(name);
    return i < 0 ? null : process.argv[i + 1];
  };
  const base = (flag("--base") ?? SITE).replace(/\/$/, "");
  const get = (path) => fetch(base + path, { redirect: "manual" });
  const map = await (await get("/sitemap.xml")).text();
  // a local copy writes its own address in the sitemap: only the path counts
  const paths = [...map.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(
    (m) => new URL(m[1]).pathname
  );
  if (!paths.length) throw new Error("the sitemap lists no pages");
  const pages = {};
  const queue = [...new Set(paths)];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let at = queue.shift(); at; at = queue.shift()) {
        const res = await get(at);
        const html = (await res.text()).replaceAll(base, SITE);
        pages[at] = {
          status: res.status,
          header: res.headers.get("x-robots-tag") ?? "",
          ...readPage(html, at),
        };
      }
    })
  );
  for (const at of Object.keys(pages))
    pages[at].from = Object.keys(pages).filter((p) => p !== at && pages[p].links.includes(at));
  const only = flag("--only") ?? "/";
  const shown = [...new Set(paths)].filter((p) => p.startsWith(only));
  let bad = 0;
  for (const at of shown) {
    const wrong = faults(at, pages);
    if (wrong.length) bad++;
    const p = pages[at];
    console.log(`${wrong.length ? "FAULT" : "ok   "} ${at}`);
    console.log(
      `      ${p.title} (${p.title.length}) | ${p.description.length} letters | html ${p.lang}`
    );
    console.log(`      linked from ${p.from.length}: ${p.from.slice(0, 5).join(" ")}`);
    if (Object.keys(p.languages).length)
      console.log(`      languages ${Object.keys(p.languages).join(" ")}`);
    for (const w of wrong) console.log(`      - ${w}`);
  }
  console.log(`${shown.length} pages, ${bad} with a fault. ${paths.length} in the sitemap.`);
  if (flag("--json")) fs.writeFileSync(flag("--json"), JSON.stringify(pages, null, 1));
  process.exitCode = bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
