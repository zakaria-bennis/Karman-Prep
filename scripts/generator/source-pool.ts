/*
 * Practice-pool sources only (orchestrator, 2026-12-03): a generated question may be drafted only from
 * a real question that is an original in pool "practice". Pool "test" holds the reals kept back for
 * the full-length exams and pool "tryout" the trial ones; a variant of one, served in practice, would
 * show a student an exam question's wording before the exam. The loader's dry run and the mark-graded
 * plan both refuse a row whose source fails this check. Rows graded "new" have no source and pass.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type SourceRow = { id: string; origin: string | null; pool: string | null };

/** Why a source may not be drafted from; null when it may (an original in pool practice). */
export function sourcePoolProblem(sourceId: string, src: SourceRow | undefined): string | null {
  if (!src) return `source ${sourceId} not found`;
  if (src.origin !== "original") return `source ${sourceId} is origin ${src.origin ?? "missing"}`;
  if (src.pool !== "practice") return `source ${sourceId} is in pool ${src.pool ?? "missing"}`;
  return null;
}

/** The origin and pool of each source id, read 100 at a time. */
export async function readSources(
  db: SupabaseClient,
  ids: string[]
): Promise<Map<string, SourceRow>> {
  const list = [...new Set(ids.filter(Boolean))];
  const m = new Map<string, SourceRow>();
  for (let i = 0; i < list.length; i += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id, origin, pool")
      .in("id", list.slice(i, i + 100));
    if (error) throw new Error(`source pools: ${error.message}`);
    for (const r of (data ?? []) as SourceRow[]) m.set(r.id, r);
  }
  return m;
}
