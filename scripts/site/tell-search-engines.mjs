#!/usr/bin/env node
// Tells Bing and the other IndexNow search engines that Karman's public pages changed, so they come back in
// hours, not weeks. Google does not take part: it reads the sitemap through Search Console. Run it after a
// deploy (npm run search:tell); add --dry to see the list and send nothing.
//
// The key is public on purpose: the file public/<key>.txt on the live site proves the site is ours.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = "https://karmanprep.com";
const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public");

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

/** Every address in a sitemap that is on our own site. */
export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
    .map((m) => m[1])
    .filter((u) => new URL(u).origin === SITE);
}

async function read(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  return res.text();
}

async function main() {
  const key = indexNowKey();
  const urlList = sitemapUrls(await read(`${SITE}/sitemap.xml`));
  if (!urlList.length) throw new Error("the live sitemap lists no pages");
  console.log(urlList.join("\n"));
  if (process.argv.includes("--dry")) return console.log(`${urlList.length} pages. Nothing sent.`);
  const live = (await read(`${SITE}/${key}.txt`)).trim();
  if (live !== key) throw new Error("the key file is not live yet: deploy first");
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE).host, key, urlList }),
  });
  if (!res.ok) throw new Error(`IndexNow answered ${res.status}: ${await res.text()}`);
  console.log(`${urlList.length} pages sent (${res.status}).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
