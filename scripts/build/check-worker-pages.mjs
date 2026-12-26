// Checks the built Worker itself (run `npm run cf:build` first), in OpenNext's local preview:
//   node scripts/build/check-worker-pages.mjs open     with no site password
//   node scripts/build/check-worker-pages.mjs locked   with one, made up here
//
// open: the pages built once (open-next.config.ts) come from the page cache, the pages that change with
// the date do not, the cached copies have no address of their own, and a built page also answers the
// request Next.js's own links make for its data.
// locked: the site password still stands in front of the built pages.
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { indexNowKey } from "../site/tell-search-engines.mjs";

const side = process.argv[2] === "locked" ? "locked" : "open";
const PORT = 8787;
const BASE = `http://localhost:${PORT}`;
const BUILT = ["/about", "/guarantee", "/schools", "/for-tutors", "/terms", "/privacy"];
// drawn per visit: the home page, the SAT Program, Pricing and Private tutoring so that words put live
// from the Page Studio reach the next visitor (src/lib/live-words/slots.ts LIVE_PAGES)
const FRESH = ["/", "/pricing", "/program", "/faq", "/private-tutoring"];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const failures = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failures.push(what);
};

if (existsSync(".dev.vars")) throw new Error(".dev.vars is already here; move it away first");
// the Worker does not see the shell's variables, so the placeholder Clerk key is handed on
const vars = [`CLERK_SECRET_KEY=${process.env.CLERK_SECRET_KEY ?? "sk_test_placeholder"}`];
if (side === "locked") vars.push("SITE_PASSWORD=made-up-for-this-check");
writeFileSync(".dev.vars", vars.join("\n") + "\n");
// Cloudflare's own AI (the tutor's voice) has no local copy: with its binding the preview asks for a Cloudflare
// login before it starts. No page here uses it, so this check runs without it.
const CONFIG = "wrangler.check.toml";
const whole = readFileSync("wrangler.toml", "utf8");
const without = whole.replace(/^\[ai\]\nbinding = "AI"\n/m, "");
if (/^\[ai\]/m.test(without)) throw new Error("wrangler.toml's [ai] has changed; update this check");
writeFileSync(CONFIG, without);
const server = spawn(
  "npx",
  ["opennextjs-cloudflare", "preview", "--config", CONFIG, "--port", String(PORT)],
  { stdio: ["ignore", "inherit", "inherit"], detached: true }
);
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
      // not followed: the sign-in page that an unknown address is sent to is not the cached copy
      const res = await fetch(BASE + path, { redirect: "manual" });
      check(res.status !== 200, `${path} has no page of its own (${res.status})`);
    }

    // The public pages use plain links, which load each page whole. The parent portal's guarantee page
    // opens /refunds with Next.js's own link, which asks for the page's data instead: the same cached copy.
    const res = await fetch(`${BASE}/refunds?_rsc=check`, { headers: { RSC: "1" } });
    const type = res.headers.get("content-type") ?? "";
    const body = await res.text();
    check(
      res.status === 200 && type.startsWith("text/x-component") && body.length > 500,
      `/refunds answers a link's request for its data (${res.status} ${type}, ${body.length} letters)`
    );
    // what search engines and AI assistants ask for: each answers by itself, never with the sign-in page
    const key = indexNowKey();
    for (const [path, says] of [
      ["/robots.txt", "Sitemap: https://karmanprep.com/sitemap.xml"],
      ["/sitemap.xml", "<loc>https://karmanprep.com/pricing</loc>"],
      ["/llms.txt", "# Karman Prep"],
      [`/${key}.txt`, key],
    ]) {
      const file = await fetch(BASE + path, { redirect: "manual" });
      const text = await file.text();
      check(file.status === 200 && text.includes(says), `${path} answers (${file.status})`);
    }
    const consent = await fetch(`${BASE}/api/consent`);
    check(consent.status === 200, `/api/consent answers (${consent.status})`);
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
  rmSync(CONFIG, { force: true });
}
console.log(failures.length ? `\n${failures.length} failed` : "\nall passed");
process.exit(failures.length ? 1 : 0);
