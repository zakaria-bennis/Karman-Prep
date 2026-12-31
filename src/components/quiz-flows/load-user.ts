/* Server only. The signed-in student for a quiz-flow page, from the student portal's context. */
import { loadStudentContext } from "@/lib/student/context";
import { accountRow } from "@/lib/student/account";
import { studentSettings } from "@/lib/portal/student-settings";
import { readStudyChoice } from "@/lib/portal/study-choice";
import { readClasses } from "@/lib/study-plan/classes";
import type { ShellUser, Told } from "./types";

export async function loadFlowUser(
  /** Called the moment the student is known, before their account is read: a page starts its own reads. */
  onKnown?: (clerkId: string) => void
): Promise<{ clerkId: string; user: ShellUser }> {
  const ctx = await loadStudentContext(onKnown);
  return {
    clerkId: ctx.clerkId,
    // the new frame (StageFrame) has no tabs and no account menu, so nav and menu stay empty
    user: {
      name: ctx.firstName,
      email: ctx.email,
      free: ctx.plan.id === "free" && !ctx.hadPlan,
    },
  };
}

/** What the account knows for the level check's result: the goal, the SAT date and the plan's choices. None of
 *  it when the read fails: the browser's own answers then stand, as for a student who gave none. */
export async function loadTold(clerkId: string): Promise<Told | undefined> {
  const [row, settings] = await Promise.all([
    accountRow(clerkId).catch(() => null),
    studentSettings(clerkId),
  ]);
  if (!row) return undefined;
  const choice = readStudyChoice(settings?.prefs);
  return {
    goal: typeof row.goal_sat_score === "number" ? row.goal_sat_score : null,
    satDate: typeof row.sat_test_date === "string" ? row.sat_test_date.slice(0, 10) : null,
    hours: choice?.hours ?? null,
    days: choice?.days ?? null,
    classes: readClasses(settings?.prefs),
  };
}
