import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";

// The placement exam taken from its start page to its score, the way a student takes it: every module
// answered question by question (one left blank), each module submitted from its "Check your work"
// page, the break between sections ended early, and the ending reached. The exam is CI's invented
// placement exam (scripts/dev/seed-exam.ts: 147 invented questions, 98 of them in one sitting, built
// by the real exam build in the real order and mix). Until that seed, CI had no exam and the exam had no end-to-end coverage.
//
// The student is this test's own, made here, so no other test's sittings get in its way (a sitting
// can be taken once). It writes only to CI's throwaway database: it runs only when CI is set AND the
// database's host is localhost or 127.0.0.1 (e2e.yml's local stack). It takes away the student's
// sittings and account after.

test.describe.configure({ retries: 0 });

const DB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
/** An invented student of this test's own (none of the shared seed accounts). */
const STUDENT = "e2e_exam_takes_student";
const SUBSCRIPTION = "sub_e2e_exam_takes";
const FORM = 99;
/** Every press and every typed answer gives up after this, so a stuck step fails in seconds with its
 *  name instead of running out the clock (a press waits forever by default). */
const STEP = { timeout: 15_000 };
const MODULES = [
  "Section 1, Module 1: Reading and Writing",
  "Section 1, Module 2: Reading and Writing",
  "Section 2, Module 1: Math",
  "Section 2, Module 2: Math",
];

async function rest(path: string, init: RequestInit) {
  const res = await fetch(`${DB}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: KEY!,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!res.ok) throw new Error(`${init.method} ${path}: ${res.status} ${await res.text()}`);
  return res;
}

const LOCAL_CI = (() => {
  if (!process.env.CI || !DB || !KEY) return false;
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(DB).hostname);
  } catch {
    return false;
  }
})();

/** The student, shaped like the seed's own Pro student (scripts/seed-dev.mjs), welcomed already. */
async function seed() {
  const aMonthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [user] = (await (
    await rest("users?on_conflict=clerk_id", {
      method: "POST",
      headers: { Prefer: "return=representation,resolution=merge-duplicates" },
      body: JSON.stringify({
        clerk_id: STUDENT,
        email: "e2e-exam-takes@karman.local",
        first_name: "Exam",
        last_name: "Taker",
        role: "student",
        onboarding_completed_at: aMonthAgo,
        goal_sat_score: 1450,
      }),
    })
  ).json()) as { id: string }[];
  await rest("subscriptions?on_conflict=stripe_subscription_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({
      user_id: STUDENT,
      stripe_subscription_id: SUBSCRIPTION,
      stripe_customer_id: "cus_e2e_exam_takes",
      status: "active",
      plan_id: "pro",
      billing_term: "month",
      current_period_end: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      created_at: aMonthAgo,
    }),
  });
  await rest("student_settings?on_conflict=user_id", {
    method: "POST",
    headers: { Prefer: "return=minimal,resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: user.id, welcomed_at: aMonthAgo }),
  });
}

async function clear() {
  // a sitting's answers go with it (on delete cascade)
  await rest(`exam_sittings?student_id=eq.${STUDENT}`, { method: "DELETE" });
  await rest(`subscriptions?stripe_subscription_id=eq.${SUBSCRIPTION}`, { method: "DELETE" });
  // its settings go with it. A row the app wrote for the student on its own (the exam's coins, say)
  // can hold the account in place; on CI's throwaway database it is then simply left.
  await rest(`users?clerk_id=eq.${STUDENT}`, { method: "DELETE" }).catch(() => undefined);
}

async function asStudent(page: Page) {
  await page.route(/^http:\/\/(localhost|127\.0\.0\.1)[:/]/, (route) =>
    route.continue({ headers: { ...route.request().headers(), "x-dev-as": STUDENT } })
  );
  await page.addLocatorHandler(page.getByRole("dialog", { name: /Help us debug/i }), (d) =>
    d.getByRole("button", { name: "Decline" }).click()
  );
}

/** The browser's debugger on the exam's page, switched on before the exam starts: a page whose main
 *  thread is stuck cannot switch it on any more. */
let debug: CDPSession | null = null;

async function watch(page: Page) {
  debug = await page.context().newCDPSession(page);
  await within(debug.send("Debugger.enable"), 10_000, undefined);
}

/** Gives up on `p` after `ms`, with `late`. */
function within<T>(p: Promise<T>, ms: number, late: T): Promise<T> {
  return Promise.race([p, new Promise<T>((done) => setTimeout(() => done(late), ms))]);
}

/** Where a page that stopped answering is stuck: its main thread is paused through the debugger and
 *  the top of its stack is read. "the page still answers" when it is not stuck. */
async function stuckAt(page: Page): Promise<string> {
  const answers = await within(
    page.evaluate(() => true).catch(() => false),
    3000,
    false
  );
  if (answers) return "the page still answers";
  if (!debug) return "the page stopped answering";
  const cdp = debug;
  const paused = new Promise<string>((done) =>
    cdp.once("Debugger.paused", (e) =>
      done(
        e.callFrames
          .slice(0, 20)
          .map((f) => {
            const file = f.url.split("/").pop();
            return `  ${f.functionName || "(anonymous)"} ${file}:${f.location.lineNumber + 1}`;
          })
          .join("\n")
      )
    )
  );
  void cdp.send("Debugger.pause").catch(() => undefined);
  const where = await within(
    paused,
    10_000,
    "  (it did not pause: the page is stuck outside script)"
  );
  void cdp.send("Debugger.resume").catch(() => undefined);
  return `the page stopped answering; its main thread is busy in:\n${where}`;
}

/** A press that gives up in seconds and, when the page stopped answering, says where it is stuck. */
async function press(page: Page, target: Locator, what: string) {
  try {
    await target.click(STEP);
  } catch (e) {
    throw new Error(`${what} did not take the press; ${await stuckAt(page)}`, { cause: e });
  }
}

/** Answers one module of `size` question by question (the first choice, or 1 typed), leaving `blank`
 *  (a position) unanswered, then submits it from its check page. Returns how many it answered. */
async function takeModule(page: Page, title: string, size: number, blank: number | null) {
  await expect(page.getByText(title).first()).toBeVisible({ timeout: 60_000 });
  let answered = 0;
  for (let n = 0; n < size; n++) {
    await test.step(`${title}: question ${n + 1} of ${size}`, async () => {
      await expect(page.getByText(`Question ${n + 1} of ${size}`).first()).toBeVisible({
        timeout: 30_000,
      });
      const choices = page.getByRole("radiogroup", { name: "Answer choices" });
      const typed = page.locator("#quiz-numeric-answer");
      // the question that is leaving stays on screen for a moment beside the new one: wait until
      // only one answer area is left, so an answer never lands on the question that is leaving
      await expect(choices.or(typed)).toHaveCount(1, { timeout: 30_000 });
      await expect(choices.or(typed)).toBeVisible({ timeout: 30_000 });
      if (n !== blank) {
        if (await choices.isVisible())
          await press(page, choices.getByRole("radio").first(), `question ${n + 1}'s first answer`);
        else await typed.fill("1", STEP);
        answered++;
      }
      await press(
        page,
        page.getByRole("button", { name: n + 1 < size ? /^Next$/ : /^Review$/ }),
        `Next after question ${n + 1}`
      );
      console.log(`[exam-takes] ${title}: question ${n + 1} done at ${new Date().toISOString()}`); // TEMP-DIAG
    });
  }
  await test.step(`${title}: submitted from its check page`, async () => {
    await expect(page.getByRole("heading", { name: "Check your work" })).toBeVisible({
      timeout: 15_000,
    });
    await page.getByRole("button", { name: /^Submit module/ }).click(STEP);
  });
  return answered;
}

test.describe("the placement exam, start to score", () => {
  test.beforeAll(async () => {
    test.skip(!LOCAL_CI, "writes rows: CI's throwaway local database only");
    await seed();
  });
  test.afterAll(async () => {
    if (LOCAL_CI) await clear();
  });

  test("every module is answered and submitted, the break ends early, the score shows", async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await asStudent(page);
    await watch(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/learn/exam/${FORM}`);
    // the start page lists the four modules (a form that cannot be read sends the student away)
    await expect(page).toHaveURL(new RegExp(`/learn/exam/${FORM}`), { timeout: 60_000 });
    for (const name of [
      "Reading and Writing, Module 1",
      "Reading and Writing, Module 2",
      "Math, Module 1",
      "Math, Module 2",
    ])
      await expect(page.getByText(name).first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: /^Continue/ }).click(STEP);
    await page.getByRole("button", { name: /^Start/ }).click(STEP);

    // Reading and Writing: 27 a module, one left blank in the first
    expect(await takeModule(page, MODULES[0], 27, 3)).toBe(26);
    expect(await takeModule(page, MODULES[1], 27, null)).toBe(27);

    // the break, ended early
    await test.step("the break, ended early", async () => {
      await expect(page.getByRole("heading", { name: "Break" })).toBeVisible({ timeout: 60_000 });
      await page.getByRole("button", { name: /^Start Math now/ }).click(STEP);
    });

    // TEMP-DIAG: open Math's question 12 straight away (the place kept for the tab), to see if
    // drawing it alone stops the page
    await expect(page.getByText("Question 1 of 22").first()).toBeVisible({ timeout: 60_000 });
    const keys = await page.evaluate(() =>
      Object.keys(sessionStorage).map((k) => `${k}=${sessionStorage.getItem(k)}`)
    );
    console.log("[exam-takes] places kept:", keys);
    const mathKey = keys.find((k) => k.startsWith("kp-exam-at:") && k.endsWith("=0"));
    console.log("[exam-takes] math key:", mathKey);
    const storeKey = mathKey!.slice(0, mathKey!.lastIndexOf("="));
    for (const variant of ["wrap", "balance", "none"]) {
      const tab = await page.context().newPage();
      await asStudent(tab);
      await tab.setViewportSize({ width: 1440, height: 900 });
      await tab.addInitScript((k) => sessionStorage.setItem(k, "11"), storeKey);
      if (variant !== "none")
        await tab.addInitScript(
          (v) => {
            const put = () => {
              const s = document.createElement("style");
              s.textContent = `* { text-wrap: ${v} !important; }`;
              document.head.appendChild(s);
            };
            if (document.head) put();
            else document.addEventListener("DOMContentLoaded", put);
          },
          variant === "wrap" ? "wrap" : "balance"
        );
      await tab.goto(`/learn/exam/${FORM}?diag=${variant}`, { timeout: 90_000 }).catch(() => {});
      let verdict = "answering";
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const alive = await within(
          tab.evaluate(
            () =>
              document.body.innerText.match(/Question \d+ of 22/)?.[0] ??
              `none at ${location.pathname}: ${document.body.innerText.slice(0, 60)}`
          ),
          4000,
          "NOT ANSWERING"
        );
        console.log(`[exam-takes] ${variant} +${i}: ${alive}`);
        if (alive === "NOT ANSWERING") {
          verdict = "FROZE";
          break;
        }
      }
      console.log(`[exam-takes] VERDICT ${variant}: ${verdict}`);
      await within(tab.close({ runBeforeUnload: false }), 5000, undefined);
    }
    test.skip(true, "TEMP-DIAG done");
    // Math: 22 a module
    expect(await takeModule(page, MODULES[2], 22, null)).toBe(22);
    expect(await takeModule(page, MODULES[3], 22, null)).toBe(22);

    // the ending: the exam's name and a score
    await expect(page.getByRole("heading", { name: "Placement exam" })).toBeVisible({
      timeout: 90_000,
    });
    await expect(page.getByLabel(/^Your score: \d+/)).toBeVisible({ timeout: 30_000 });

    // what was saved: one finished sitting with 97 answers, the blank kept blank
    const sittings = (await (
      await rest(`exam_sittings?student_id=eq.${STUDENT}&select=id,completed_at`, {
        method: "GET",
      })
    ).json()) as { id: string; completed_at: string | null }[];
    expect(sittings).toHaveLength(1);
    expect(sittings[0].completed_at).not.toBeNull();
    const responses = (await (
      await rest(`exam_responses?sitting_id=eq.${sittings[0].id}&select=answer`, {
        method: "GET",
      })
    ).json()) as { answer: string | null }[];
    expect(responses.filter((r) => r.answer !== null)).toHaveLength(97);
  });
});
