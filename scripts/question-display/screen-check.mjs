#!/usr/bin/env node
/**
 * Opens stored questions on the real quiz screen and measures what only a screen can tell: a page
 * that scrolls sideways, words cut off at an edge, a table that scrolls without saying so, math
 * that failed to draw, a table's words broken inside a word. Reads no database and changes nothing.
 *
 *   npx tsx --env-file=.env.local scripts/question-display/check-bank.ts --save /outside/bank.jsonl
 *   QUIZ_BANK_FILE=/outside/bank.jsonl node tests/quiz-shell/fixture/server.mjs     (another terminal)
 *   QUIZ_BANK_FILE=/outside/bank.jsonl node scripts/question-display/screen-check.mjs [--all] [--out f]
 *
 * It opens the questions that can fail this way: a table, graph answers, or a long piece of math.
 * --all opens every question, and --only <file> the ones an earlier --out file names. Exits 1 when it
 * finds something.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const URL_BASE = process.env.QUIZ_FIXTURE_URL ?? "http://127.0.0.1:4319";
const SCREENS = [
  { name: "laptop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
  { name: "small phone", width: 320, height: 640 },
];
const PAGES = 2;
/** A page is opened afresh after this many questions, so its memory stays small. */
const FRESH_EVERY = 250;
const LONG_MATH = 45;

const args = process.argv.slice(2);
if (!process.env.QUIZ_BANK_FILE) throw new Error("QUIZ_BANK_FILE names no file");
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : null;
const bank = readFileSync(process.env.QUIZ_BANK_FILE, "utf8").trim().split("\n").map(JSON.parse);
/** Its longest pieces of math: between dollar marks or \( \), or a line that is only an equation. */
const longMath = (t) =>
  [...(t ?? "").matchAll(/\$\$?([^$]+)\$|\\\((.+?)\\\)|^(?!.*[a-z]{4})(.*=.*)$/gim)].some(
    (m) => (m[1] ?? m[2] ?? m[3]).length >= LONG_MATH
  );
const canFail = (q) =>
  q.figure_table_data ||
  JSON.stringify(q.figure_spec ?? "").includes('"type":"table"') ||
  q.answer_choices.some((c) => c.choice_table_data || c.choice_figure_spec) ||
  (q.subject === "math" &&
    (longMath(q.question_text) || q.answer_choices.some((c) => longMath(c.choice_text))));
const only = args.includes("--only") ? args[args.indexOf("--only") + 1] : null;
const again = only && new Set(JSON.parse(readFileSync(only, "utf8")).map((b) => b.id));
const picked = bank
  .map((q, i) => ({ q, i }))
  .filter(({ q }) => (again ? again.has(q.id) : args.includes("--all") || canFail(q)));

/** Runs in the page: what is wrong with the question on screen. */
function measure() {
  const found = [];
  const root = document.querySelector("[data-quiz-shell]");
  if (!root) return ["the quiz did not draw"];
  if (document.documentElement.scrollWidth > innerWidth + 1)
    found.push("the page scrolls sideways");
  if (root.querySelector(".katex-error")) found.push("math failed to draw");
  const cut = new Set();
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (
      el.closest(
        ".katex-mathml, .sr-only, [aria-hidden='true']:not(.katex-html):not(.katex-html *)"
      )
    )
      continue;
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || getComputedStyle(el).visibility === "hidden") continue;
    for (let a = el; a && a !== document.body; a = a.parentElement) {
      const flow = getComputedStyle(a).overflowX;
      if (flow === "visible") continue;
      const box = a.getBoundingClientRect();
      if (box.width <= 2) break; // words kept for screen readers only
      const over = r.right > box.right + 2 || r.left < box.left - 2;
      // A table that slides says so (TableView's swipe line).
      if (over && (flow === "auto" || flow === "scroll")) {
        let near = a;
        for (let up = 0; up < 4 && near.parentElement; up++) near = near.parentElement;
        const told = near.querySelector("[data-swipe-line][data-shown='true']");
        if (!told) cut.add(`"${n.textContent.trim().slice(0, 30)}" needs an unannounced slide`);
      } else if (over) cut.add(`"${n.textContent.trim().slice(0, 30)}" is cut off`);
      if (over) break;
    }
  }
  // A one-word cell on two lines is a word broken in the middle.
  for (const cell of root.querySelectorAll("td, th")) {
    const t = cell.textContent.trim();
    if (!/^[A-Za-z]{4,}$/.test(t)) continue;
    range.selectNodeContents(cell);
    const tops = new Set([...range.getClientRects()].map((x) => Math.round(x.top / 8)));
    if (tops.size > 1) cut.add(`the word "${t}" is broken across lines`);
  }
  found.push(...[...cut].slice(0, 5));
  return found;
}

console.log(`${picked.length} of ${bank.length} questions to open`);
const browser = await chromium.launch();
const bad = [];
for (const s of SCREENS) {
  const phone = s.width < 700;
  let next = 0;
  await Promise.all(
    Array.from({ length: PAGES }, async () => {
      while (next < picked.length) {
        const context = await browser.newContext({
          viewport: { width: s.width, height: s.height },
          isMobile: phone,
          hasTouch: phone,
          colorScheme: "dark",
          reducedMotion: "reduce",
        });
        const page = await context.newPage();
        let broke = "";
        page.on("pageerror", (e) => (broke = String(e).slice(0, 120)));
        await page.goto(`${URL_BASE}/bank.html?i=${picked[next].i}`);
        await page.waitForSelector("[data-quiz-shell]", { timeout: 60_000 });
        for (let n = 0; n < FRESH_EVERY && next < picked.length; n++) {
          const { q, i } = picked[next++];
          const show = async (settle) => {
            broke = "";
            await page.evaluate((at) => window.showQuestion(at), i);
            await page.evaluate(
              (ms) =>
                new Promise((done) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done, ms)))
                ),
              settle
            );
            const wrong = await page.evaluate(measure);
            return broke ? [`an error: ${broke}`, ...wrong] : wrong;
          };
          let found = await show(60);
          if (found.length) found = await show(900); // slow to settle is not wrong
          for (const problem of found) bad.push({ i, id: q.id, screen: s.name, problem });
        }
        await context.close();
      }
    })
  );
  console.log(
    `${s.name}: ${picked.length} opened, ${bad.filter((b) => b.screen === s.name).length} finds`
  );
}
await browser.close();
if (out) writeFileSync(out, JSON.stringify(bad, null, 1));
for (const b of bad) console.log(`${b.id}  ${b.screen}  ${b.problem}`);
console.log(`${new Set(bad.map((b) => b.id)).size} of ${picked.length} questions with something`);
if (bad.length) process.exitCode = 1;
