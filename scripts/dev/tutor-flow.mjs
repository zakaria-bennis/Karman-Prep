// The tutor portal's main loop, pressed through in a real browser: open a session, end it, read
// the drafted parent note, send it. Then assign homework from the student's page.
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ executablePath: process.env.KP_CHROME || undefined });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = "http://localhost:3130";
const wait = (ms) => page.waitForTimeout(ms);
const [student, booking] = process.argv.slice(2);
await page.goto(`${base}/tutor?student=${student}&session=${booking}`, {
  waitUntil: "domcontentloaded",
  timeout: 180000,
});
await page.getByRole("button", { name: "End session" }).waitFor({ timeout: 120000 });
await wait(1500);
await page
  .getByRole("button", { name: "Question 2" })
  .click({ force: true })
  .catch(() => undefined);
await wait(800);
await page.getByRole("button", { name: "End session" }).click({ force: true });
await page.getByRole("dialog").waitFor();
await wait(800);
console.log(
  "DRAFT:\n" + (await page.locator("dialog textarea, [role=dialog] textarea").inputValue())
);
console.log("NEXT TIME:", await page.locator("[role=dialog] input").inputValue());
await page.getByRole("button", { name: "Send to parents" }).click({ force: true });
await page.getByText("parents have it").waitFor({ timeout: 60000 });
console.log("SENT:", (await page.getByRole("dialog").innerText()).replace(/\n/g, " / "));
await page.getByRole("button", { name: "Done" }).click({ force: true });
await page.getByRole("button", { name: "Assign" }).first().waitFor({ timeout: 120000 });
await wait(1500);
await page.getByRole("button", { name: "Assign" }).first().click({ force: true });
await page.getByRole("dialog").waitFor();
await wait(800);
console.log(
  "ASSIGN SHEET:",
  (await page.getByRole("dialog").innerText()).replace(/\n/g, " / ").slice(0, 600)
);
await page.locator("[role=dialog] input[type=search]").fill("circle");
await wait(600);
await page.locator("[role=dialog] button[aria-pressed]").last().click({ force: true });
await page
  .getByRole("dialog")
  .getByRole("button", { name: /^Assign/ })
  .click({ force: true });
await page.getByText("Done ticks itself off").waitFor({ timeout: 60000 });
console.log("ASSIGNED:", (await page.getByRole("dialog").innerText()).replace(/\n/g, " / "));
console.log("PAGE ERRORS:", errors.length ? errors.join("\n") : "none");
await browser.close();
