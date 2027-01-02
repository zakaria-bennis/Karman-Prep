import "server-only";
/*
 * When the week's three exams are used, Today says when the next one opens, as the Exams page does
 * (lib/exams/start-rule.ts has the rule; a class or session today is told by homework.ts). Worked out from the
 * sittings the page has read already.
 */
import { isPlacement, nextExam } from "@/lib/exams/placement";
import { FALLBACK_TIME_ZONE, dayTime, weekCount } from "@/lib/exams/start-rule";
import { accountRow } from "@/lib/student/account";
import type { StudentRows } from "./student-rows";

/** The moment the next exam opens, and how it is said: "Monday at 4:10 pm". */
export type ExamOpens = { at: string; say: string };

/** Null when one may be started now, when the next is the placement exam, which is never held back, and while
 *  one is still open: Today then leads back to it. */
export async function examOpensAt(
  clerkId: string,
  sittings: StudentRows["sittings"],
  nowMs: number
): Promise<ExamOpens | null> {
  try {
    const all = await sittings;
    if (all.some((s) => s.completed_at === null)) return null;
    const next = nextExam(all.map((s) => s.form));
    if (next === null || isPlacement(next)) return null;
    const { nextAt } = weekCount(
      all.map((s) => s.started_at),
      new Date(nowMs)
    );
    if (!nextAt) return null;
    const zone = (await accountRow(clerkId))?.time_zone;
    const words = dayTime(nextAt, typeof zone === "string" ? zone : FALLBACK_TIME_ZONE);
    return { at: nextAt.toISOString(), say: words.replace(", ", " at ") };
  } catch (error) {
    // the Exams page asks again before anything is started
    console.error("[exams] when the next one opens could not be worked out", error);
    return null;
  }
}

/** The form of the exam that is open now, or null. One left to run out was handed in before the sittings were
 *  read (student-rows.ts), so an open one's clock runs. */
export const examRunning = async (sittings: StudentRows["sittings"]): Promise<number | null> =>
  sittings.then(
    (all) => all.find((s) => s.completed_at === null)?.form ?? null,
    () => null
  );
