import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { isLocalDatabaseUrl } from "@/lib/dev/local-database";

// A Math Endless run opens on whatever question it draws, and an unfinished run is taken up again by
// the next test. A test that needs answer choices used to type 7 into each typed question on the way,
// a miss each time; three misses end a run. Three typed questions in a row left the first test with
// no choices, and the next one with that same run and no heart to spare (run 52415454818). So a typed
// question gets its own right answer here, read from the test database: no draw can end the run.

const CURRENT = "[data-quiz-frame]:not([data-exiting])";
/** More typed questions in a row than the seeded bank holds (scripts/dev/seed-practice-math.ts). */
const MOST = 20;

/** The right answer to question `number` of the student's open Math Endless run. */
async function rightAnswer(student: string, number: number): Promise<string> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!isLocalDatabaseUrl(url)) throw new Error("these tests read a local test database only");
  const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY ?? "", {
    auth: { persistSession: false },
  });
  const run = await db
    .from("quiz_runs")
    .select("sequence")
    .eq("student_id", student)
    .eq("scope", "endless:section:math")
    .is("completed_at", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .single();
  if (run.error) throw new Error(`the open run: ${run.error.message}`);
  const id = (run.data.sequence as string[])[number - 1];
  if (!id) throw new Error(`the open run has no question ${number}`);
  const question = await db.from("quiz_questions").select("correct_answer").eq("id", id).single();
  if (question.error) throw new Error(`question ${number}: ${question.error.message}`);
  return String(question.data.correct_answer);
}

/** From an open Math Endless run, on to its first question with answer choices. */
export async function toChoiceQuestion(page: Page, student: string) {
  const frame = page.locator(CURRENT);
  const choices = frame.locator('[data-quiz-pane="question"]').getByRole("radio").first();
  // the answered question may still be fading out beside the new one, its box read-only
  const typed = page.locator("#quiz-numeric-answer:not([readonly])");
  for (let i = 0; i < MOST; i++) {
    // one or the other is drawn before either is looked for
    await expect(choices.or(typed).first()).toBeVisible();
    if (await choices.isVisible()) return;
    const label = await frame
      .getByLabel(/^Question \d+$/)
      .first()
      .getAttribute("aria-label");
    const number = Number(label?.replace(/\D/g, ""));
    await typed.fill(await rightAnswer(student, number));
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    // Next stands where Submit stood: within half a second it is the second tap of a double tap, which the portal does not
    // hear, so that nobody skips an explanation by it (secondTap.ts). Pressed until the next question comes, and only
    // while this one is the one on screen, so never past it.
    const at = (n: number) => frame.getByLabel(`Question ${n}`, { exact: true }).first();
    await expect(async () => {
      if (await at(number).isVisible())
        await page.getByRole("button", { name: "Next", exact: true }).click({ timeout: 1000 });
      await expect(at(number + 1)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 15_000 });
  }
  throw new Error(`${MOST} typed questions in a row`);
}
