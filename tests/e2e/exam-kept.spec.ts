import { expect, test, type Page } from "@playwright/test";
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
  await page.getByRole("button", { name: "Next", exact: true }).click();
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
});
