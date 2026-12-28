/*
 * Server only. A student's row under a skill that has ended, and the row of the skill that carries on for it, are read
 * as one until the hand move folds them (scripts/bank/move-skills). So what is written to the one that carries on is
 * written to the ended one as well, in the same request: from then on both say the newest, and whichever a reader or
 * the move takes, it is that. The ended row is never made where there is none, and never deleted here, so the site
 * before the 79 skills can still be brought back.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { endedInto } from "@/lib/skills/ids72";

/** `rows`, and each again under every ended skill the student still has a row for. Throws when that cannot be read. */
export async function withEndedRows<T extends { student_id: string; skill_id: string }>(
  db: SupabaseClient,
  table: "student_skill72_levels" | "student_skill72_reviews",
  rows: readonly T[]
): Promise<T[]> {
  const ended = rows.flatMap((r) => endedInto(r.skill_id).map((old) => ({ ...r, skill_id: old })));
  if (!ended.length) return [...rows];
  const { data, error } = await db
    .from(table)
    .select("skill_id")
    .eq("student_id", rows[0].student_id)
    .in(
      "skill_id",
      ended.map((r) => r.skill_id)
    );
  if (error) throw new Error("Rows of ended skills could not be read");
  const there = new Set(((data ?? []) as { skill_id: string }[]).map((r) => r.skill_id));
  return [...rows, ...ended.filter((r) => there.has(r.skill_id))];
}
