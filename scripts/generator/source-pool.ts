/*
 * Practice-pool sources only (orchestrator, 2026-12-03): a generated question may be drafted only from
 * a real question that is an original in pool "practice". Pool "test" holds the reals kept back for
 * the full-length exams and pool "tryout" the trial ones; a variant of one, served in practice, would
 * show a student an exam question's wording before the exam. The loader's dry run and the mark-graded
 * plan both refuse a row whose source fails this check. Rows graded "new" have no source and pass.
 *
 * Same skill (orchestrator, 2026-12-03): the loader binds a row to the skill being generated in
 * question_skills72, so a stem-based row must come from a source tagged with that same skill;
 * otherwise the made question would sit under a skill its own source does not belong to.
 *
 * Source's catalog skill (orchestrator, 2026-12-04): a stem-based row is filed under its source's
 * catalog skill (sourceCatalogOf), so serving puts it in the same sets as its source.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type SourceRow = {
  id: string;
  origin: string | null;
  pool: string | null;
  /** the source's question_skills72 tags */
  skills?: string[];
  /** the source's quiz_questions.skill_id */
  skill_id?: string | null;
  /** the catalog skill its answer_key_entries evidence files it under (approved_tags), which is what
   *  serving filters on (assembler/bank.ts sampleCatalogSkill) */
  catalog_tag?: string | null;
};

/** The catalog skill a source is filed under: its evidence tag (what serving reads; it wins when
 *  quiz_questions.skill_id differs), else its skill_id; null when it is filed under none (the
 *  variant then keeps the bridge's first catalog skill, placementFor). */
export function sourceCatalogOf(src: SourceRow | undefined): string | null {
  return src?.catalog_tag ?? src?.skill_id ?? null;
}

/** Why a source may not be drafted from; null when it may (an original in pool practice). */
export function sourcePoolProblem(sourceId: string, src: SourceRow | undefined): string | null {
  if (!src) return `source ${sourceId} not found`;
  if (src.origin !== "original") return `source ${sourceId} is origin ${src.origin ?? "missing"}`;
  if (src.pool !== "practice") return `source ${sourceId} is in pool ${src.pool ?? "missing"}`;
  return null;
}

/** Why a row of `skill` may not come from this source; null when the source carries that tag. */
export function sourceSkillProblem(
  skill: string,
  sourceId: string,
  src: SourceRow | undefined
): string | null {
  if (!src) return `source ${sourceId} not found`;
  const tags = src.skills ?? [];
  if (!tags.includes(skill))
    return `source ${sourceId} is tagged ${tags.join("+") || "nothing"}, not ${skill}`;
  return null;
}

/** The origin, pool, 72-skill tags and catalog skill of each source id, read 100 at a time. */
export async function readSources(
  db: SupabaseClient,
  ids: string[]
): Promise<Map<string, SourceRow>> {
  const list = [...new Set(ids.filter(Boolean))];
  const m = new Map<string, SourceRow>();
  for (let i = 0; i < list.length; i += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("id, origin, pool, skill_id")
      .in("id", list.slice(i, i + 100));
    if (error) throw new Error(`source pools: ${error.message}`);
    for (const r of (data ?? []) as SourceRow[]) m.set(r.id, { ...r, skills: [] });
    const tags = await db
      .from("question_skills72")
      .select("question_id, skill_id")
      .in("question_id", list.slice(i, i + 100));
    if (tags.error) throw new Error(`source skills: ${tags.error.message}`);
    for (const t of (tags.data ?? []) as { question_id: string; skill_id: string }[])
      m.get(t.question_id)?.skills?.push(t.skill_id);
    const ev = await db
      .from("answer_key_entries")
      .select(
        "question_id, a:raw_model_response->approved_tags->>catalog_skill_id, b:raw_model_response->evidence->approved_tags->>catalog_skill_id"
      )
      .in("question_id", list.slice(i, i + 100));
    if (ev.error) throw new Error(`source catalog tags: ${ev.error.message}`);
    for (const e of (ev.data ?? []) as {
      question_id: string;
      a: string | null;
      b: string | null;
    }[]) {
      const src = m.get(e.question_id);
      const tag = e.a ?? e.b;
      if (src && tag) src.catalog_tag = tag;
    }
  }
  return m;
}
