// Walks the local site as made-up people and has the recorder write down what each thing they do asks of
// the database. Needs the private copy, recorder.mjs on 3999 and the site on 3400, sent through it.
// node scripts/load/record.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("@playwright/test");
const SITE = process.env.SITE ?? "http://127.0.0.1:3400";
const REC = process.env.REC ?? "http://127.0.0.1:3999";
const WHO = {
  history: "dev_seed_student_pro",
  fresh: "dev_seed_student_maya_pro",
  exam: process.env.EXAM_STUDENT ?? "dev_walk_fx4",
  chat: "dev_seed_cohort_mate_1",
  chatTutor: "dev_seed_tutor_david",
  parent: "dev_seed_parent",
  tutor: "dev_seed_tutor",
  teacher: "dev_seed_riverton_teacher",
};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function mark(name) {
  const was = await (await fetch(`${REC}/__mark${name ? `?name=${name}` : ""}`)).json();
  if (was.name) console.log(`${was.name}: ${was.requests} requests, ${was.kb} KB`);
}
async function page(name, who, path, init = {}) {
  const ask = () => fetch(SITE + path, { ...init, headers: { "x-dev-as": who, ...init.headers } });
  await (await ask()).text(); // once before, so what the server keeps in memory is there, as on a busy day
  await wait(600);
  await mark(name);
  const res = await ask();
  await res.text();
  await wait(700);
  await mark(null);
  if (!res.ok) console.log(`  ${name} answered ${res.status}`);
}
const json = (body) => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

if (!process.env.ONLY) {
  await page("today-history", WHO.history, "/dashboard/student");
  await page("today-new", WHO.fresh, "/dashboard/student");
  await page("parent-home", WHO.parent, "/dashboard/parent");
  await page("tutor-home", WHO.tutor, "/tutor");
  await page("teacher-home", WHO.teacher, "/school");
  await page("chat-me", WHO.chat, "/api/chat/me");
  await page("chat-threads", WHO.chat, "/api/chat/dm/threads");
  await page("chat-dm", WHO.chat, `/api/chat/dm?withUserId=${WHO.chatTutor}&limit=60`);
  await page(
    "chat-presence",
    WHO.chat,
    "/api/chat/presence",
    json({ typing: null, watch: { withClerkId: WHO.chatTutor } })
  );
}

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? "/opt/pw-browsers/chromium",
});
async function as(who) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addCookies([{ name: "kp-dev-as", value: who, url: SITE }]);
  const p = await context.newPage();
  p.setDefaultTimeout(20_000);
  const away = [
    [
      p.getByRole("dialog", { name: /Help us debug/i }),
      (d) => d.getByRole("button", { name: "Decline" }).click(),
    ],
    [p.getByRole("button", { name: "Skip", exact: true }), (b) => b.click()],
    [
      p.getByRole("dialog", { name: "Today's challenge question" }),
      (d) => d.getByRole("button", { name: "Later" }).click(),
    ],
    [p.getByRole("button", { name: "Let's go" }), (b) => b.click()],
  ];
  for (const [what, go] of away) await p.addLocatorHandler(what, go);
  return p;
}
const choose = async (p, n = 0) => {
  const choice = p.locator("[data-choice-words]").nth(n);
  await p.locator("[data-choice-words], input[inputmode]").first().waitFor();
  if (await choice.count()) await choice.click();
  else await p.locator("input[inputmode]").first().fill("1");
};
if (!process.env.ONLY || process.env.ONLY === "set")
  try {
    const p = await as(WHO.history);
    await p.goto(`${SITE}/dashboard/student?page=library`);
    await p.locator("[data-ready]").getByRole("button", { name: /^Math/ }).first().click();
    await wait(2000);
    await mark("set-start");
    // another skill each time it is recorded: a set left open would be gone on with instead
    await p
      .getByRole("button", { name: /^Start/ })
      .nth(Number(process.env.SKILL ?? 3))
      .click();
    await p.locator("[data-choice-words], input[inputmode]").first().waitFor();
    await wait(1500);
    for (let i = 1; i <= 2; i++) {
      await choose(p);
      await mark("set-answer");
      await p.getByRole("button", { name: "Submit" }).click();
      await wait(1800);
      await mark("set-next");
      await p.getByRole("button", { name: /^Next/ }).last().click();
      await wait(1500);
      await mark(null);
    }
    // on to the end: the last answer closes the set and gives the points, the coins and the new levels
    const end = p.getByRole("button", { name: "Finish", exact: true });
    const submit = p.getByRole("button", { name: "Submit" });
    for (let i = 0; i < 30 && !(await end.count()); i++) {
      await choose(p);
      await mark("set-finish"); // each answer writes over the one before, so the last one stays
      await submit.click();
      await wait(1500);
      if (await end.count()) break;
      await p.getByRole("button", { name: /^Next/ }).last().click();
      await submit.waitFor();
    }
    await wait(1000);
    await mark(null);
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
  } catch (e) {
    if (process.env.SHOT)
      await browser.contexts()[0]?.pages()[0]?.screenshot({ path: process.env.SHOT });
    console.log("the set stopped:", e.message.split("\n")[0]);
    process.exitCode = 1;
  }
if (!process.env.ONLY || process.env.ONLY === "exam")
  try {
    const p = await as(WHO.exam);
    const page = `${SITE}/learn/exam/${process.env.FORM ?? 1}`;
    await p.goto(page);
    await p.locator("[data-choice-words], input[inputmode]").first().waitFor();
    await wait(800);
    await mark("exam-open");
    await p.goto(page);
    await p.locator("[data-choice-words], input[inputmode]").first().waitFor();
    await wait(1000);
    await choose(p, Number(process.env.CHOICE ?? 1));
    await mark("exam-save"); // the exam saves by itself every 15 seconds
    await wait(17_000);
    await mark(null);
  } catch (e) {
    console.log("the exam stopped:", e.message.split("\n")[0]);
    process.exitCode = 1;
  }
await browser.close();
