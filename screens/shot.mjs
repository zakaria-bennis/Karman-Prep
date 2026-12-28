import { createRequire } from "node:module";
const { chromium } = createRequire("/Users/zakariabennis/Karman-Prep/package.json")("@playwright/test");
const S = "/private/tmp/claude-501/s/907851727570/scratchpad/mock/";
const b = await chromium.launch();
for (const [n, w, h, s] of [["laptop", 1440, 900, 1.5], ["phone", 390, 844, 2]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s });
  for (const k of (process.argv[2] ?? "abcd")) { await p.goto("file://" + S + k + ".html"); await p.waitForTimeout(300); await p.screenshot({ path: S + `${k}-${n}.png` });
    console.log(k, n, await p.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => { const r = e.getBoundingClientRect(); return e.tagName !== "IMG" && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1); }).length), "outside"); }
}
await b.close();
