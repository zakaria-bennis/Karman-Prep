// Walk the tutor portal: each page at phone and desktop width, dark and light, screenshots and
// console errors. Usage: node walk.mjs <outDir> <who> [paths...]
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [out, who, ...paths] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const base = "http://localhost:3130";
const browser = await chromium.launch({ executablePath: process.env.KP_CHROME || undefined });
const errors = [];
const sizes = [
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "desktop", width: 1440, height: 900, mobile: false },
];
for (const size of sizes) {
  for (const look of ["dark", "light"]) {
    const ctx = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      deviceScaleFactor: 1,
      isMobile: size.mobile,
      hasTouch: size.mobile,
      colorScheme: look,
    });
    const page = await ctx.newPage();
    page.on(
      "console",
      (m) =>
        m.type() === "error" &&
        errors.push(`${size.name} ${look} ${page.url()}: ${m.text().slice(0, 300)}`)
    );
    page.on("pageerror", (e) =>
      errors.push(`${size.name} ${look} PAGEERROR ${page.url()}: ${e.message.slice(0, 300)}`)
    );
    for (const p of paths) {
      const sep = p.includes("?") ? "&" : "?";
      await page.goto(`${base}${p}${look === "light" ? `${sep}night=0` : ""}`, {
        waitUntil: "domcontentloaded",
        timeout: 120000,
      });
      await page.waitForTimeout(4500);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      if (scroll > 1) errors.push(`${size.name} ${look} ${p}: sideways scroll ${scroll}px`);
      const name = `${who}-${p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home"}-${size.name}-${look}.jpg`;
      await page.screenshot({ path: `${out}/${name}`, fullPage: true, type: "jpeg", quality: 70 });
    }
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(`${out}/${who}-errors.txt`, errors.join("\n") || "none");
console.log(errors.length ? errors.join("\n") : "no errors");
