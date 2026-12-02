// Walks the generated-questions review queue end to end against the local dev server (port 3140):
// opens a skill, approves the first question with the "1" key, undoes it with "u", approves again by
// button, and reports what the review table holds. Also measures whether the decision card covers the
// quiz's own bottom bar. Usage: node scripts/dev/admin-review-check.mjs <skill-id> <out.png>
import { chromium } from "@playwright/test";
import { execSync } from "node:child_process";

const [skill, out] = process.argv.slice(2);
const sql = (q) =>
  execSync(`docker exec supabase_db_karman-local psql -U postgres -At -c "${q}"`).toString().trim();
const browser = await chromium.launch({
  executablePath:
    "/Users/zakariabennis/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell",
});
const page = await (
  await browser.newContext({
    viewport: process.env.PHONE ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: !!process.env.PHONE,
    hasTouch: !!process.env.PHONE,
    deviceScaleFactor: process.env.PHONE ? 2 : 1,
  })
).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const count = () =>
  Number(sql(`select count(*) from generated_question_reviews where skill_id='${skill}'`));
/** Waits (up to a minute, the dev server compiles actions on first use) for the review count. */
async function until(n) {
  for (let i = 0; i < 60; i++) {
    if (count() === n) return n;
    await page.waitForTimeout(1000);
  }
  return count();
}
const before = Number(
  sql(`select count(*) from generated_question_reviews where skill_id='${skill}'`)
);
await page.goto(`http://localhost:3140/admin/bank/review?skill=${skill}`, {
  waitUntil: "networkidle",
  timeout: 240000,
});
await page.waitForSelector('aside[aria-label="Your decision"]', { timeout: 60000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: out });
const card = await page.locator('aside[aria-label="Your decision"]').boundingBox();
const bars = await page.evaluate(() =>
  [...document.querySelectorAll("[data-quiz-shell] button")]
    .map((b) => ({ t: b.textContent?.trim().slice(0, 20), r: b.getBoundingClientRect() }))
    .filter((x) => x.r.bottom > window.innerHeight - 140 && x.r.width > 0)
    .map((x) => ({
      t: x.t,
      x: Math.round(x.r.x),
      y: Math.round(x.r.y),
      w: Math.round(x.r.width),
      h: Math.round(x.r.height),
    }))
);
const overlaps = bars.filter(
  (b) =>
    card &&
    b.x < card.x + card.width &&
    b.x + b.w > card.x &&
    b.y < card.y + card.height &&
    b.y + b.h > card.y
);
await page.keyboard.press("1");
const afterKey = await until(before + 1);
await page.getByRole("button", { name: "Undo" }).waitFor({ timeout: 60000 });
await page.waitForTimeout(500);
await page.keyboard.press("u");
const afterUndo = await until(before);
await page
  .getByRole("button", { name: /^Fix/ })
  .and(page.locator(":enabled"))
  .click({ timeout: 60000 });
await page.waitForTimeout(800);
const askedForNote = await page
  .getByRole("alert")
  .textContent()
  .catch(() => null);
await page.getByLabel("Note").fill("Check test: two choices could be right");
await page.getByRole("button", { name: /^Fix/ }).click({ timeout: 60000 });
await until(before + 1);
const fixed = sql(
  `select verdict||' | '||coalesce(note,'') from generated_question_reviews where skill_id='${skill}' order by reviewed_at desc limit 1`
);
const hidden = sql(`select on_value from admin_switches where key='show_graded_generated'`);
console.log(
  JSON.stringify(
    {
      before,
      afterKey,
      afterUndo,
      askedForNote,
      fixed,
      gradedSwitch: hidden,
      card,
      overlaps,
      errors,
    },
    null,
    1
  )
);
await browser.close();
