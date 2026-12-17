// Worker T's service worker probe (never merged). Runs against a production build (`next start` on
// :3000) through a small proxy on :3100 that can drop every connection, come back, answer an error,
// and serve either the OLD service worker (main's) or the NEW one (this branch's) as /sw.js.
//   node t-sw-probe.mjs <old-sw.js> <new-sw.js>
import http from "node:http";
import net from "node:net";
import { readFileSync, writeFileSync } from "node:fs";
import { chromium, webkit, firefox } from "@playwright/test";

const [OLD_SW, NEW_SW] = process.argv.slice(2);
const UPSTREAM = 3000;
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;
let swFile = OLD_SW;
/** @type {http.Server | null} */
let server = null;
const sockets = new Set();

function startProxy() {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      if (req.url === "/sw.js") {
        res.writeHead(200, { "content-type": "text/javascript", "cache-control": "no-cache" });
        return res.end(readFileSync(swFile));
      }
      if (req.url.startsWith("/__boom")) {
        res.writeHead(500, { "content-type": "text/html" });
        return res.end("<title>server error 500</title><h1>boom from the server</h1>");
      }
      // Cloudflare serves public/offline.html at /offline; next start only at /offline.html
      const path = req.url === "/offline" ? "/offline.html" : req.url;
      const up = http.request(
        { port: UPSTREAM, path, method: req.method, headers: req.headers },
        (r) => {
          res.writeHead(r.statusCode ?? 502, r.headers);
          r.pipe(res);
        }
      );
      up.on("error", () => res.destroy());
      req.pipe(up);
    });
    server.on("connection", (s) => {
      sockets.add(s);
      s.on("close", () => sockets.delete(s));
    });
    server.listen(PORT, resolve);
  });
}
function stopProxy() {
  return new Promise((resolve) => {
    for (const s of sockets) s.destroy();
    server.close(() => resolve());
  });
}

const results = [];
function record(browser, name, ok, detail) {
  results.push({ browser, name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} [${browser}] ${name}${detail ? `: ${detail}` : ""}`);
}

const OFFLINE_TITLE = /offline/i;
const within = (ms, what, promise) =>
  Promise.race([
    promise,
    new Promise((_, no) => setTimeout(() => no(new Error(`${what}: no answer in ${ms} ms`)), ms)),
  ]);
async function titleOf(page) {
  return (await page.title().catch(() => "")) || "";
}
async function waitControlled(page) {
  await within(
    30000,
    "service worker control",
    page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((r) =>
          navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })
        );
      }
    })
  );
}
async function swSource(page) {
  return page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration("/");
    const url = reg?.active?.scriptURL;
    return url ? await (await fetch(url, { cache: "no-store" })).text() : "";
  });
}
/** A page load while the server is gone, back after `backAfterMs`. */
async function blip(page, path, backAfterMs) {
  await stopProxy();
  setTimeout(() => startProxy(), backAfterMs);
  await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 20000 }).catch((e) => e);
  await page.waitForTimeout(300);
  return titleOf(page);
}

async function run(name, type) {
  swFile = OLD_SW;
  const browser = await type.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    // 1. online, the OLD worker (as visitors have it today)
    const r = await page.goto(BASE + "/", { waitUntil: "load" });
    record(name, "online load", r?.status() === 200, `status ${r?.status()}`);
    const supported = await page.evaluate(
      () => "serviceWorker" in navigator && window.isSecureContext
    );
    if (!supported) {
      record(name, "service workers available", false, "not in this browser here");
      return;
    }
    await page.reload({ waitUntil: "load" });
    await waitControlled(page);
    record(name, "old worker controls the page", (await swSource(page)).includes("kp-offline-"));

    // control: the OLD worker shows the offline page on a one-second blip
    const oldBlip = await blip(page, "/pricing", 500);
    record(name, "control: old worker on a 0.5 s blip shows", true, `"${oldBlip}"`);

    // 2. update: the NEW worker replaces the old one on the next visit
    swFile = NEW_SW;
    await page.goto(BASE + "/", { waitUntil: "load" });
    const updated = await within(
      30000,
      "update",
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration("/");
        let found = false;
        reg.addEventListener("updatefound", () => (found = true));
        await reg.update();
        const deadline = Date.now() + 20000;
        while (Date.now() < deadline) {
          if (found && !reg.installing && !reg.waiting && reg.active?.state === "activated") {
            return { updatefound: found, waiting: !!reg.waiting, state: reg.active.state };
          }
          await new Promise((r) => setTimeout(r, 250));
        }
        return null;
      })
    );
    record(
      name,
      "old worker replaced by the new one (active, none waiting)",
      !!updated,
      JSON.stringify(updated)
    );
    const kept = await page.evaluate(async () =>
      (await caches.keys()).filter((k) => k.startsWith("kp-offline-"))
    );
    record(name, "one offline cache kept", kept.length === 1, kept.join(","));

    // 3. a server killed and back within a second: the real page, not the offline page
    for (const ms of [300, 600]) {
      const t = await blip(page, "/pricing", ms);
      record(
        name,
        `new worker on a ${ms} ms blip shows the real page`,
        !!t && !OFFLINE_TITLE.test(t),
        `"${t}"`
      );
    }

    // 4. a server's own error page is passed through
    const boom = await page.goto(BASE + "/__boom", { waitUntil: "load" });
    const boomText = await page.textContent("body").catch(() => "");
    record(
      name,
      "server 500 page passed through",
      boom?.status() === 500 && /boom/.test(boomText ?? ""),
      `status ${boom?.status()}`
    );
    const nf = await page.goto(BASE + "/no-such-page-t", { waitUntil: "load" });
    const nfTitle = await titleOf(page);
    record(
      name,
      "404 page passed through",
      nf?.status() === 404 && !OFFLINE_TITLE.test(nfTitle),
      `status ${nf?.status()} "${nfTitle}"`
    );

    // 5. offline, then back online
    await context.setOffline(true);
    await page
      .goto(BASE + "/pricing", { waitUntil: "domcontentloaded", timeout: 20000 })
      .catch((e) => e);
    const off = await titleOf(page);
    record(name, "offline shows Karman's offline page", OFFLINE_TITLE.test(off), `"${off}"`);
    await page.screenshot({ path: `shots-out/sw-offline-${name}.png` });
    await context.setOffline(false);
    const back = await page.goto(BASE + "/pricing", { waitUntil: "load" });
    const backTitle = await titleOf(page);
    record(
      name,
      "back online shows the real page",
      back?.status() === 200 && !OFFLINE_TITLE.test(backTitle),
      `"${backTitle}"`
    );

    // 6. a long outage (server down 4 s) still ends on the offline page, not a hang
    const t0 = Date.now();
    const long = await blip(page, "/pricing", 4000);
    record(
      name,
      "server down 4 s shows the offline page",
      OFFLINE_TITLE.test(long),
      `"${long}" after ${Date.now() - t0} ms`
    );
    await new Promise((r) => setTimeout(r, 4200));
  } catch (error) {
    record(name, "run", false, String(error).slice(0, 300));
  } finally {
    await browser.close();
  }
}

await startProxy();
for (const [name, type] of [
  ["chromium", chromium],
  ["webkit", webkit],
  ["firefox", firefox],
]) {
  await within(240000, name, run(name, type)).catch((e) => record(name, "run", false, String(e)));
}
writeFileSync("shots-out/sw-results.json", JSON.stringify(results, null, 2));
await stopProxy();
process.exit(results.some((r) => !r.ok && !r.name.startsWith("service workers")) ? 1 : 0);
