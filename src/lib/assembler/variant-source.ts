import "server-only";
/*
 * Where a generated variant's answers count: where its real question is filed (founder,
 * 2026-12-02: number variants keep a real question's wording). A variant is never in the sub-skill
 * map, and its 72-skill tag is the skill it was generated for, so on its own id it would credit the
 * skill's catch-all. Serving files it by its real question (variant-family.ts sourceOf), and so must
 * credit: levels, progress, the Mistake Log and results all read the same answer here.
 *
 * `primeVariantSources(ids)` reads the questions not seen yet in one batched read (only generated
 * rows can be variants) and keeps the answer; `sourceIdOf(id)` then gives the real question's id, or
 * the id itself. A question's family never changes, so the answers are kept for the process. A read
 * that fails leaves those ids unknown: they credit by their own id this time and are asked again.
 */
import { createAdminClient } from "@/lib/supabase/server";
import { VARIANT_PREFIX, variantFamilyOf } from "./variant-family";

/** id to the real question's id, or null for a question that is not a variant. */
const known = new Map<string, string | null>();
const KEEP = 50_000;

/** The real question a variant's answers count for; any other question's own id. Sync: prime first. */
export function sourceIdOf(questionId: string): string {
  return known.get(questionId) ?? questionId;
}

/** Reads, once, which of these questions are variants and of what. Never throws. */
export async function primeVariantSources(questionIds: readonly string[]): Promise<void> {
  const ask = [...new Set(questionIds.filter((id) => id && !known.has(id)))];
  if (!ask.length) return;
  if (known.size + ask.length > KEEP) known.clear();
  for (let i = 0; i < ask.length; i += 200) {
    const batch = ask.slice(i, i + 200);
    try {
      const { data, error } = await createAdminClient()
        .from("quiz_questions")
        .select("id, origin, generator")
        .in("id", batch)
        .filter("origin", "eq", "generated");
      if (error) throw new Error(error.message);
      const found = new Map(
        ((data ?? []) as unknown as { id: string; origin: string; generator: unknown }[]).map(
          (row) => [row.id, variantFamilyOf(row)]
        )
      );
      for (const id of batch) {
        const family = found.get(id);
        known.set(id, family ? family.slice(VARIANT_PREFIX.length) : null);
      }
    } catch (error) {
      console.error("[variant-source] could not read which questions are variants:", error);
    }
  }
}

/** For tests: forget every answer. */
export function forgetVariantSources(): void {
  known.clear();
}
