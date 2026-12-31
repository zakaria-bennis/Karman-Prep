/*
 * Server only. A practice done in class takes no answer once it is over, whatever a student's page still holds:
 * its teacher is showing the answers by then. The question on the screen as it ended is taken for a moment
 * (practice-rules.ts, mayAnswer). Homework, "Assign the rest" included, has no such end.
 */
import "server-only";
import type { RunRecord, RunResponse } from "@/lib/assembler/run-types";
import { untypedAdmin } from "@/lib/school/db";
import { mayAnswer, type PracticeTimes } from "@/lib/school/practice-rules";
import { assignmentOfScope } from "../class-scope";
import { PRACTICE_OVER } from "../nothing-to-review";

export async function assertPracticeOn(
  run: Pick<RunRecord, "scope">,
  responses: readonly Pick<RunResponse, "answeredAt">[]
): Promise<void> {
  const id = assignmentOfScope(run.scope);
  if (!id) return;
  const { data, error } = await untypedAdmin()
    .from("school_assignments")
    .select("practice_started_at, practice_minutes, practice_ended_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Homework could not be loaded");
  const times = data as PracticeTimes | null;
  if (
    times &&
    !mayAnswer(
      times,
      responses.map((r) => r.answeredAt),
      Date.now()
    )
  )
    throw new Error(PRACTICE_OVER);
}
