import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { asStudent, clearStudent, LOCAL_CI, rest, seedStudent } from "./support/own-student";

// No answer given in an exam is ever lost: not by a line that drops, a reload, or another device. On a
// laptop, an iPad and a phone: an answer, two more with the connection cut, the connection back; then the
// same exam opened on a second device, an answer changed there, and the first device reloaded.

const FORM = 99;
const SCREENS = [
  { name: "laptop", width: 1440, height: 900, touch: false },
  { name: "ipad", width: 820, height: 1180, touch: true },
  { name: "phone", width: 390, height: 844, touch: true },
];

/** An answer goes three seconds after it was given, and every fifteen after that: room for a slow line. */
const SAVED = { timeout: 45_000 };

const studentOn = (screen: string) => `e2e_exam_kept_${screen}`;
const radio = (page: Page, n: number) =>
  page.getByRole("radiogroup", { name: "Answer choices" }).getByRole("radio").nth(n);

/** On question `n`, its own choices there and the last question's gone. */
async function onQuestion(page: Page, n: number) {
  await expect(page.getByRole("button", { name: `Question ${n} of 27` })).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Answer choices" })).toHaveCount(1);
}

async function next(page: Page, to: number) {
  // a press in a question's first quarter second is not meant, and does nothing (PrimaryAction.tsx)
  const there = page.getByRole("button", { name: `Question ${to} of 27` });
  await expect(async () => {
    if (!(await there.isVisible()))
      await page.getByRole("button", { name: "Next", exact: true }).click({ timeout: 2000 });
    await expect(there).toBeVisible({ timeout: 1000 });
  }).toPass();
  await onQuestion(page, to);
}

async function pick(page: Page, n: number) {
  await radio(page, n).click();
  await expect(radio(page, n)).toHaveAttribute("aria-checked", "true");
}

async function saved(student: string) {
  const [sitting] = await (
    await rest(`exam_sittings?student_id=eq.${student}&select=id`, { method: "GET" })
  ).json();
  if (!sitting) return [];
  const rows = (await (
    await rest(
      `exam_responses?sitting_id=eq.${sitting.id}&answer=not.is.null&select=position,answer&order=position`,
      { method: "GET" }
    )
  ).json()) as { position: number; answer: string }[];
  return rows.map((r) => `${r.position}${r.answer}`);
}

type Plan = { modules: { key: string; startedAt: string | null; seconds: number }[] };
const sittingOf = async (student: string): Promise<{ id: string; plan: Plan }> =>
  (
    await (
      await rest(`exam_sittings?student_id=eq.${student}&select=id,plan`, { method: "GET" })
    ).json()
  )[0];

/** How long the first module has been over; negative while it runs. */
async function secondsOver(student: string) {
  const first = (await sittingOf(student)).plan.modules[0];
  return (Date.now() - Date.parse(first.startedAt!)) / 1000 - first.seconds;
}

/** As if the first module had been started so long ago that only `seconds` are left. */
async function leaveOnTheClock(student: string, seconds: number) {
  const { id, plan } = await sittingOf(student);
  const first = plan.modules[0];
  first.startedAt = new Date(Date.now() - (first.seconds - seconds) * 1000).toISOString();
  await rest(`exam_sittings?id=eq.${id}`, { method: "PATCH", body: JSON.stringify({ plan }) });
}

test.describe("an exam's answers are kept", () => {
  test.skip(!LOCAL_CI, "writes rows: CI's throwaway local database only");

  for (const screen of SCREENS)
    test(`through a dropped line, a second device and a reload (${screen.name})`, async ({
      browser,
    }) => {
      test.setTimeout(180_000);
      const student = studentOn(screen.name);
      await seedStudent(student);
      const device = async () => {
        const context = await browser.newContext({
          viewport: { width: screen.width, height: screen.height },
          hasTouch: screen.touch,
          reducedMotion: "reduce",
        });
        const page = await context.newPage();
        await asStudent(page, student);
        await page.goto(`/learn/exam/${FORM}`);
        return { context, page };
      };
      try {
        const first = await device();
        await first.page.getByRole("button", { name: /^Continue/ }).click();
        await first.page.getByRole("button", { name: /^Start/ }).click();
        await onQuestion(first.page, 1);
        await pick(first.page, 0);
        await expect.poll(async () => (await saved(student)).length, SAVED).toBe(1);

        await first.context.setOffline(true);
        await next(first.page, 2);
        await pick(first.page, 1);
        await next(first.page, 3);
        await pick(first.page, 2);
        await first.context.setOffline(false);
        // nothing is pressed: they are sent by themselves
        await expect.poll(async () => (await saved(student)).length, SAVED).toBe(3);

        const second = await device();
        await second.page.getByRole("button", { name: /^Question \d+ of 27$/ }).click();
        await second.page.getByRole("button", { name: /^Question 2, answered/ }).click();
        await onQuestion(second.page, 2);
        await expect(radio(second.page, 1)).toHaveAttribute("aria-checked", "true");
        const before = await saved(student);
        await pick(second.page, 3);
        await expect.poll(() => saved(student), SAVED).not.toEqual(before);
        const after = await saved(student);
        expect(after).toHaveLength(3);

        // the first device still shows its own older answer: reloaded, it has the later one
        await first.page.reload();
        await first.page.getByRole("button", { name: /^Question \d+ of 27$/ }).click();
        await first.page.getByRole("button", { name: /^Question 2, answered/ }).click();
        await onQuestion(first.page, 2);
        await expect(radio(first.page, 3)).toHaveAttribute("aria-checked", "true");
        expect(await saved(student)).toEqual(after);
        await first.context.close();
        await second.context.close();
      } finally {
        await clearStudent(student);
      }
    });

  // The time runs out with the connection cut, and the browser dies with it: what was given in time is still
  // graded, and the next module starts with its whole time.
  for (const screen of SCREENS)
    test(`though the time runs out offline and the tab dies (${screen.name})`, async ({
      browser,
    }) => {
      test.setTimeout(240_000);
      const student = `${studentOn(screen.name)}_late`;
      await seedStudent(student);
      const device = async (storageState?: Awaited<ReturnType<BrowserContext["storageState"]>>) => {
        const context = await browser.newContext({
          viewport: { width: screen.width, height: screen.height },
          hasTouch: screen.touch,
          reducedMotion: "reduce",
          storageState,
        });
        const page = await context.newPage();
        await asStudent(page, student);
        await page.goto(`/learn/exam/${FORM}`);
        return { context, page };
      };
      try {
        const { context, page } = await device();
        await page.getByRole("button", { name: /^Continue/ }).click();
        await page.getByRole("button", { name: /^Start/ }).click();
        await onQuestion(page, 1);
        await pick(page, 0);
        await expect.poll(async () => (await saved(student)).length, SAVED).toBe(1);
        await leaveOnTheClock(student, 30);
        await page.reload();
        await page.getByRole("button", { name: /^Question \d+ of 27$/ }).waitFor();
        const at = await page.getByRole("button", { name: /^Question \d+ of 27$/ }).textContent();
        if (!at?.includes("1")) throw new Error(`reopened on ${at}`);
        await context.setOffline(true);
        await next(page, 2);
        await pick(page, 1);
        await next(page, 3);
        await pick(page, 2);
        // the time is over, and the twenty seconds a slow line is given too
        await page
          .getByText(/^Saving/)
          .first()
          .waitFor({ timeout: 60_000 });
        await expect.poll(() => secondsOver(student), { timeout: 60_000 }).toBeGreaterThan(25);
        expect(await saved(student)).toHaveLength(1);
        // what a browser that died still has: nothing of the tab, all of the device
        const left = await context.storageState();
        await context.setOffline(false);
        await page.close({ runBeforeUnload: false });
        await context.close();

        const again = await device(left);
        await onQuestion(again.page, 1);
        await expect.poll(async () => (await saved(student)).length, SAVED).toBe(3);
        await again.context.close();
      } finally {
        await clearStudent(student);
      }
    });
});
