// The database stops for a while under two students at work, in a real browser: one in an exam, one in a practice
// set. They go on answering. Once it is back, everything they answered has to be there, and nothing twice.
// Needs the private copy, the site on SITE, and a student at an exam's last part:
//   OPEN=1 node scripts/load/exam-together.mjs 1 1 <a finished exam's student>
//   node scripts/load/database-stops.mjs <seconds it is gone> <practice student> [folder for pictures]
import { execFileSync } from "node:child_process";
import { chromium } from "@playwright/test";
const SITE = process.env.SITE ?? "http://127.0.0.1:3400";
const DB = process.env.DB ?? "supabase_db_karman-student";
if (!/^http:\/\/127\.0\.0\.1:/.test(SITE)) throw new Error("only this computer's own site");
const [gone, practicer, folder] = process.argv.slice(2);
if (!/^\d+$/.test(gone ?? "") || !/^\w+$/.test(practicer ?? ""))
  throw new Error("usage: database-stops.mjs <seconds> <practice student> [folder]");
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const sql = (text) => docker("exec", DB, "psql", "-U", "postgres", "-XAtqc", text);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`);

const browser = await chromium.launch(
  process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}
);
async function open(who) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: "kp-dev-as", value: who, url: SITE }]);
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);
  for (const [seen, press] of [
    [page.getByRole("dialog", { name: /Help us debug/i }), "Decline"],
    [page.getByRole("dialog", { name: "Today's challenge question" }), "Later"],
  ])
    await page.addLocatorHandler(seen, (d) => d.getByRole("button", { name: press }).click());
  await page.addLocatorHandler(page.getByRole("button", { name: /^(Skip|Let's go)$/ }), (x) =>
    x.click()
  );
  return page;
}
const picture = (page, name) => folder && page.screenshot({ path: `${folder}/${name}.png` });
const notices = (page) =>
  page.locator('[role="alert"], [role="status"]').evaluateAll((all) =>
    all
      .filter((e) => e.checkVisibility())
      .map((e) => e.innerText.replace(/\s+/g, " ").trim())
      .filter(Boolean)
  );
const choice = (page) => page.locator("[data-choice-words], input[inputmode]").first();
async function answer(page) {
  const choices = page.locator("[data-choice-words]");
  if (await choices.count()) await choices.nth(1).click();
  else await page.locator("input[inputmode]").first().fill("7");
}

const exam = await open("dev_together_1");
await exam.goto(`${SITE}/learn/exam/99`);
await choice(exam).waitFor();
await wait(2000);
const practice = await open(practicer);
await practice.goto(`${SITE}/dashboard/student?page=library`);
await practice.locator("[data-ready]").getByRole("button", { name: /^Math/ }).first().click();
await wait(2500);
await practice
  .getByRole("button", { name: /^(Start|Continue|Resume|Go on)/ })
  .first()
  .click();
await choice(practice).waitFor();
await wait(2000);
const runId = sql(
  `select id from quiz_runs where student_id = '${practicer}' and completed_at is null order by started_at desc limit 1`
);
const inExam = () =>
  Number(
    sql(`select count(*) from exam_responses r join exam_sittings s on s.id = r.sitting_id
      where s.student_id = 'dev_together_1' and r.module = 'm2' and r.answer is not null`)
  );
const inSet = () =>
  Number(sql(`select count(*) from quiz_run_responses where run_id = '${runId}'`));
const before = { exam: inExam(), set: inSet() };

await answer(exam);
await wait(12_000);
say(`one answer in the exam: the database has ${inExam() - before.exam}`);
docker("stop", "-t", "2", DB);
say("the database is gone");
const back = Date.now() + Number(gone) * 1000;
let answered = 1;
for (; answered < 5; answered++) {
  await exam.getByRole("button", { name: /^Next/ }).last().click();
  await wait(800);
  await answer(exam);
  await wait(1500);
}
await answer(practice);
await practice.getByRole("button", { name: "Submit" }).click();
await wait(20_000);
say(`exam says: ${JSON.stringify(await notices(exam))}`);
say(`practice says: ${JSON.stringify(await notices(practice))}`);
await picture(exam, "exam-gone");
await picture(practice, "practice-gone");
await wait(Math.max(0, back - Date.now()));
docker("start", DB);
while (
  !/accepting/.test(
    (() => {
      try {
        return docker("exec", DB, "pg_isready", "-U", "postgres");
      } catch {
        return "";
      }
    })()
  )
)
  await wait(500);
say("the database is back");
for (let s = 0; s < 90; s += 5) {
  await wait(5000);
  const has = inExam() - before.exam;
  if (has >= answered) {
    say(`the exam's ${answered} answers are all there, by themselves, after ${s + 5} s`);
    break;
  }
  if (s === 85) say(`the exam has ${has} of ${answered} answers`);
}
say(
  `practice: the set has ${inSet() - before.set} new answers by itself; it says ${JSON.stringify(await notices(practice))}`
);
await picture(practice, "practice-back");
const submit = practice.getByRole("button", { name: /^(Submit|Try again)/ }).first();
if (await submit.isVisible().catch(() => false)) {
  await submit.click();
  await wait(6000);
}
await picture(practice, "practice-after");
const set = inSet() - before.set;
say(
  `practice after pressing once more, where it can be: ${set} new answer in the set (one was given)`
);
const all = inExam() - before.exam;
await browser.close();
process.exit(all === answered && set === 1 ? 0 : 1);
