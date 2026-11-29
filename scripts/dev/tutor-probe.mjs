// Read a tutor portal page as text: what it says, its buttons, anything off-screen or overlapping,
// console errors. Usage: node tutor-probe.mjs <path> [width] [clickText...]
import { chromium } from "@playwright/test";
const [path, width = "1440", ...clicks] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.KP_CHROME || undefined });
const w = Number(width);
const page = await browser.newPage({
  viewport: { width: w, height: w < 600 ? 844 : 900 },
  isMobile: w < 600,
  hasTouch: w < 600,
});
const errors = [];
page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 240)));
page.on("pageerror", (e) => errors.push("PAGEERROR " + e.message.slice(0, 240)));
await page.goto(`http://localhost:3130${path}`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForTimeout(3000);
// wait for any loading placeholder to go
await page
  .waitForFunction(() => !document.querySelector('[class*="skeleton"]'), null, { timeout: 90000 })
  .catch(() => undefined);
await page.waitForTimeout(800);
for (const c of clicks) {
  const el = page
    .getByRole("button", { name: c, exact: false })
    .or(page.getByRole("link", { name: c }))
    .first();
  await el
    .click({ timeout: 15000 })
    .catch((e) => errors.push(`click ${c}: ${e.message.split("\n").slice(0, 12).join(" | ")}`));
  await page.waitForTimeout(3500);
}
const report = await page.evaluate(() => {
  const main = document.querySelector("main");
  const text = ((main?.innerText ?? "").length > 40 ? main.innerText : document.body.innerText)
    .replace(/\n{2,}/g, "\n")
    .slice(0, 2500);
  const dialog = document.querySelector('[role="dialog"]');
  const off = [...document.querySelectorAll("main *")]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1);
    })
    .slice(0, 5)
    .map((el) => `${el.tagName}.${el.className}`.slice(0, 80));
  return {
    url: location.href,
    text,
    dialog: dialog?.innerText?.slice(0, 1200) ?? null,
    off,
    scroll: document.documentElement.scrollWidth - innerWidth,
  };
});
console.log(JSON.stringify(report, null, 1));
console.log("ERRORS:", errors.length ? errors.join("\n") : "none");
await browser.close();
