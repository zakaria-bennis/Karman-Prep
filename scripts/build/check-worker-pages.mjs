// Checks the built Worker itself (run `npm run cf:build` first), in OpenNext's local preview:
//   node scripts/build/check-worker-pages.mjs open     with no site password
//   node scripts/build/check-worker-pages.mjs locked   with one, made up here
//
// open: the pages built once (open-next.config.ts) come from the page cache, the pages that change with
// the date do not, the cached copies have no address of their own, and a press on a link between two
// built pages moves there without loading the page again (the cached data Next.js asks for is readable).
// locked: the site password still stands in front of the built pages.
import { spawn } from "node:child_process";
import { existsSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const side = process.argv[2] === "locked" ? "locked" : "open";
const PORT = 8787;
const BASE = `http://localhost:${PORT}`;
const BUILT = ["/about", "/guarantee", "/schools", "/for-tutors", "/terms", "/privacy"];
const FRESH = ["/", "/pricing", "/program", "/faq", "/private-tutoring"];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

if (existsSync(".dev.vars")) throw new Error(".dev.vars is already here; move it away first");
writeFileSync(".dev.vars", side === "locked" ? "SITE_PASSWORD=made-up-for-this-check\n" : "\n");
const server = spawn("npx", ["opennextjs-cloudflare", "preview", "--port", String(PORT)], {
  stdio: ["ignore", "inherit", "inherit"],
  detached: true,
});
try {
  let up = false;
  for (let i = 0; i < 90 && !up; i++) {
    up = await fetch(`${BASE}/about`).then(
      () => true,
      () => false
    );
    if (!up) await wait(2000);
  }
  if (!up) throw new Error("the preview did not start");

  if (side === "locked") {
    for (const path of [...BUILT, ...FRESH]) {
      const res = await fetch(BASE + path, { redirect: "manual" });
      check(res.status === 401, `${path} asks for the site password (${res.status})`);
    }
  } else {
    for (const path of BUILT) {
      const res = await fetch(BASE + path);
      const cache = res.headers.get("x-nextjs-cache");
      check(res.status === 200 && cache === "HIT", `${path} is built once (${res.status} ${cache})`);
    }
    for (const path of FRESH) {
      const res = await fetch(BASE + path);
      const cache = res.headers.get("x-nextjs-cache");
      check(res.status === 200 && cache !== "HIT", `${path} is drawn per visit (${res.status} ${cache})`);
    }
    for (const path of ["/cdn-cgi/_next_cache/about.cache", "/cdn-cgi/_next_cache/"]) {
      const res = await fetch(BASE + path);
      check(res.status !== 200, `${path} has no page of its own (${res.status})`);
    }

    const browser = await chromium.launch({ channel: "chrome" });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const data = [];
    page.on("response", (res) => {
      if (res.url().includes("_rsc=")) data.push(`${res.status()} ${new URL(res.url()).pathname}`);
    });
    await page.goto(`${BASE}/terms`, { waitUntil: "load" });
    await wait(3000);
    await page.evaluate(() => (window.sameDocument = true));
    await page.locator('a[href="/privacy"]').last().click();
    await page.waitForURL("**/privacy", { timeout: 30000 });
    await wait(1500);
    check(
      (await page.evaluate(() => window.sameDocument)) === true,
      "a link from /terms to /privacy moves without loading the page again"
    );
    console.log(`     data answers: ${data.join(", ") || "none"}`);
    check(!data.some((line) => line.startsWith("5")), "no page data request failed on the server");
    await browser.close();
  }
} catch (error) {
  failures.push(String(error));
  console.error(error);
} finally {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    // already gone
  }
  rmSync(".dev.vars", { force: true });
}
console.log(failures.length ? `\n${failures.length} failed` : "\nall passed");
process.exit(failures.length ? 1 : 0);
