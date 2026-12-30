#!/usr/bin/env node
// Tells Bing and the other IndexNow search engines that Karman's public pages changed, so they come back in
// hours, not weeks. Google does not take part: it reads the sitemap through Search Console.
//
//   npm run search:tell        now, every page; add -- --dry to see the list and send nothing
//   npm run search:tell:after  right after an upload. It runs by itself after the deploy command. It comes back
//                              at once and never fails: the work goes on apart, a minute later, and only
//                              for the pages whose date in the sitemap is new since the last time.
//
// What was told, and the last run's words, are in ~/.cache/karman/.
//
// The key is public on purpose: the file public/<key>.txt on the live site proves the site is ours.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = "https://karmanprep.com";
const SELF = fileURLToPath(import.meta.url);
const PUBLIC = path.resolve(path.dirname(SELF), "../../public");
const NOTES = path.join(os.homedir(), ".cache/karman");
const TOLD = path.join(NOTES, "search-told.json");
/** The new version is everywhere by then. */
const SETTLE_MS = 60_000;
const patience = () => ({ signal: AbortSignal.timeout(20_000) });

/** The key: the name of the one file in public/ that holds its own name. */
export function indexNowKey(dir = PUBLIC) {
  const keys = fs
    .readdirSync(dir)
    .filter((f) => /^[0-9a-f]{32}\.txt$/.test(f))
    .map((f) => f.slice(0, -4))
    .filter((k) => fs.readFileSync(path.join(dir, `${k}.txt`), "utf8").trim() === k);
  if (keys.length !== 1) throw new Error(`expected one key file in public/, found ${keys.length}`);
  return keys[0];
}

/** Every address in a sitemap that is on our own site, with the date it gives ("" for none). */
export function sitemapPages(xml) {
  return new Map(
    [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
      .map(([, entry]) => [
        entry.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1] ?? "",
        entry.match(/<lastmod>\s*([^<\s]+)\s*<\/lastmod>/)?.[1] ?? "",
      ])
      .filter(([url]) => URL.canParse(url) && new URL(url).origin === SITE)
  );
}

/** The pages to tell about: those with another date than the one told last. No date: always. */
export const changedPages = (pages, told) =>
  [...pages].filter(([url, date]) => !date || told[url] !== date).map(([url]) => url);

async function read(url) {
  const res = await fetch(url, patience());
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}

function toldBefore() {
  try {
    return JSON.parse(fs.readFileSync(TOLD, "utf8"));
  } catch {
    return {};
  }
}

async function tell({ dry = false, onlyChanged = false } = {}) {
  const key = indexNowKey();
  const pages = sitemapPages(await read(`${SITE}/sitemap.xml`));
  if (!pages.size) throw new Error("the live sitemap lists no pages");
  const urlList = onlyChanged ? changedPages(pages, toldBefore()) : [...pages.keys()];
  if (!urlList.length) return console.log("No page changed. Nothing sent.");
  console.log(urlList.join("\n"));
  if (dry) return console.log(`${urlList.length} pages. Nothing sent.`);
  const live = (await read(`${SITE}/${key}.txt`)).trim();
  if (live !== key) throw new Error("the key file is not live yet: deploy first");
  const res = await fetch("https://api.indexnow.org/indexnow", {
    ...patience(),
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key, urlList }),
  });
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}: ${await res.text()}`);
  fs.mkdirSync(NOTES, { recursive: true });
  fs.writeFileSync(TOLD, JSON.stringify(Object.fromEntries(pages), null, 2));
  console.log(`${urlList.length} pages sent (${res.status}).`);
}

/** Starts the work in a process of its own and comes back. Whatever goes wrong, the publish goes on. */
function tellLater() {
  try {
    fs.mkdirSync(NOTES, { recursive: true });
    const log = fs.openSync(path.join(NOTES, "search-tell.log"), "w");
    spawn(process.execPath, [SELF, "--settled"], { detached: true, stdio: ["ignore", log, log] })
      .on("error", () => {})
      .unref();
    console.log("Bing hears about the changed pages in a minute.");
  } catch (e) {
    console.log(`Bing was not told: ${e.message}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const said = (flag) => process.argv.includes(flag);
  if (said("--after-publish")) tellLater();
  else {
    if (said("--settled")) await new Promise((done) => setTimeout(done, SETTLE_MS));
    await tell({ dry: said("--dry"), onlyChanged: said("--settled") });
  }
}
