/*
 * Shared by the exam scripts: the bank as practice checks it (whole bank, held questions included), each
 * question's key status, pool and origin, and the service-role client. Never run in the app.
 */
import { createClient } from "@supabase/supabase-js";
import { CATALOG_SKILLS } from "@/data/curriculum/skill-catalog";
import { admitCatalogPool } from "@/lib/catalog-practice/session";
import { loadCatalogQuestionEvidence } from "@/lib/catalog-practice/supabase-store";
import { fetchCatalogQuestionPool } from "@/lib/supabase/queries/catalog-question-pool";
import { questionFamily } from "@/lib/assembler/bank";
import type { EngineItem } from "@/lib/sat-engine/params";

export type Meta = {
  id: string;
  answer_key_status: string | null;
  answer_verification_status: string | null;
  pool: string | null;
  /** quiz_questions.origin: not null, "original" or "generated" (migration 20261122020000). */
  origin: string | null;
};
export type PoolItem = EngineItem & { confirmed: boolean; original: boolean };

export const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
  }
);

/** A printed key used as printed, a corrected key that was verified, or a key verified by review. */
export function confirmedKey(meta: Meta | undefined): boolean {
  if (!meta) return false;
  const verification = meta.answer_verification_status ?? "";
  if (verification === "model_consensus_disagrees_with_key" || verification === "verifier_error")
    return false;
  if (
    meta.answer_key_status === "printed_key_used_no_correction" ||
    meta.answer_key_status === "corrected_key_verified"
  )
    return true;
  return verification.startsWith("verified");
}

export async function readMeta(ids: string[]): Promise<Map<string, Meta>> {
  const out = new Map<string, Meta>();
  // origin is always read: without it a generated question could pass as original (attachMeta)
  const columns = "id, answer_key_status, answer_verification_status, pool, origin";
  for (let offset = 0; offset < ids.length; offset += 200) {
    const result = await db
      .from("quiz_questions")
      .select(columns)
      .in("id", ids.slice(offset, offset + 200));
    if (result.error)
      throw new Error(`question details could not be read: ${result.error.message}`);
    for (const row of (result.data ?? []) as unknown as Meta[]) out.set(row.id, row);
  }
  return out;
}

/** Each question's family, read by id whatever its state (hidden or not), for questions the pool may
 *  no longer have. Read only; nothing is printed. */
export async function familiesOf(ids: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await db
      .from("quiz_questions")
      .select("*")
      .in("id", ids.slice(offset, offset + 100));
    if (error) throw new Error(`question families could not be read: ${error.message}`);
    for (const row of (data ?? []) as unknown as Parameters<typeof questionFamily>[0][])
      out.set(row.id, questionFamily(row));
  }
  return out;
}

/** Every question that passes the practice checks, from the whole bank (held questions included). */
export async function loadPool(): Promise<Omit<PoolItem, "confirmed" | "original">[]> {
  const items: Omit<PoolItem, "confirmed" | "original">[] = [];
  for (const skill of CATALOG_SKILLS) {
    for (let attempt = 1; ; attempt++) {
      try {
        const rows = await fetchCatalogQuestionPool(
          { skillId: skill.id, minimumDifficulty: 1, maximumDifficulty: 7 },
          "whole-bank"
        );
        const admitted = admitCatalogPool(
          skill.id,
          rows,
          await loadCatalogQuestionEvidence(rows.map((row) => row.id))
        );
        const byId = new Map(rows.map((row) => [row.id, row]));
        for (const snapshot of admitted) {
          const row = byId.get(snapshot.binding.questionId)!;
          items.push({
            id: row.id,
            section: skill.subject === "math" ? "math" : "reading",
            domainId: skill.domainId,
            skillId: skill.id,
            difficulty: snapshot.student.difficulty_level,
            format: row.answer_format === "numeric_entry" ? "student-produced" : "multiple-choice",
            family: questionFamily(row),
          });
        }
        console.log(`  ${skill.id}: ${admitted.length}`);
        break;
      } catch (error) {
        if (attempt >= 5) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
      }
    }
  }
  return items;
}

/**
 * Each question's key status and origin attached. `original` is true only for a row whose origin was
 * read as "original": a generated question (a number variant of a real one included) or a row whose
 * details could not be read never is. The exam forms and the Practice plan's fixed set take only
 * original questions (build-forms.ts, mark-practice-plan.ts), so a variant never enters an exam
 * beside its real question, and the exam scripts need no variant families.
 */
export function attachMeta(
  raw: Omit<PoolItem, "confirmed" | "original">[],
  meta: ReadonlyMap<string, Meta>
): PoolItem[] {
  return raw.map((item) => ({
    ...item,
    confirmed: confirmedKey(meta.get(item.id)),
    original: meta.get(item.id)?.origin === "original",
  }));
}

/**
 * Each question's skill among the skills (question_skills72), so exam assembly can place it in its block
 * (src/lib/sat-engine/module-blueprint.ts). Read only. A question without a tag keeps no type and is
 * placed by its catalog skill.
 */
export async function attachTypes<T extends EngineItem>(pool: readonly T[]): Promise<T[]> {
  const types = new Map<string, string>();
  const ids = pool.map((item) => item.id);
  for (let offset = 0; offset < ids.length; offset += 200) {
    const result = await db
      .from("question_skills72" as never)
      .select("question_id, skill_id")
      .in("question_id" as never, ids.slice(offset, offset + 200) as never);
    if (result.error) throw new Error(`skill tags could not be read: ${result.error.message}`);
    for (const row of (result.data ?? []) as unknown as { question_id: string; skill_id: string }[])
      types.set(row.question_id, row.skill_id);
  }
  return pool.map((item) => {
    const type = types.get(item.id);
    return type ? { ...item, type } : item;
  });
}

/** The pool with each question's key status and origin attached. */
export async function poolWithMeta(raw: Omit<PoolItem, "confirmed" | "original">[]) {
  const meta = await readMeta(raw.map((item) => item.id));
  return { meta, pool: attachMeta(raw, meta) };
}
