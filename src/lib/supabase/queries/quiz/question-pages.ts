// One page of questions for the admin lists, and the true count of all that match. The count is asked for
// first and on its own (no rows come with it), so a page past the end is brought back to the last one.
import { NONE, pageAt, type QuestionList } from "@/lib/admin/question-list";
import { adb } from "@/lib/admin/portal/db";
import { readByIds } from "@/lib/db/read-all";
import { labelFromSlug } from "@/lib/question-bank/taxonomy";
import { skill72 } from "@/lib/skills/ids72";
import { createAdminClient } from "@/lib/supabase/server";
import type { QuizQuestionWithChoices } from "@/types/quiz";

/** A question of the bank, with what became of it (statusOf). */
export type BankQuestion = QuizQuestionWithChoices & {
  origin?: string | null;
  /** When it was archived: no student gets it, and every past quiz still shows it. */
  archived_at?: string | null;
  /** What the founder said of a generated one in Review. */
  verdict?: string | null;
};

export interface QuestionPage {
  rows: BankQuestion[];
  total: number;
  page: number;
  pages: number;
  /** Questions before this page. */
  from: number;
}

/** The part of a query the filters need. */
interface Narrow {
  eq(column: string, value: string): Narrow;
  is(column: string, value: null): Narrow;
  not(column: string, operator: string, value: null): Narrow;
  or(filters: string): Narrow;
}

function narrow<Q>(query: Q, list: Omit<QuestionList, "page">): Q {
  let q = query as unknown as Narrow;
  if (list.id) return q.eq("id", list.id) as unknown as Q;
  if (list.archive === "only") q = q.not("archived_at", "is", null);
  else if (list.archive !== "with") q = q.is("archived_at", null);
  if (list.subject) q = q.eq("subject", list.subject);
  // a question with no status counts as accepted, as everywhere else (is_live)
  if (list.status === "ok") q = q.or("import_status.is.null,import_status.eq.ok");
  else if (list.status) q = q.eq("import_status", list.status);
  if (list.figure === "yes") q = q.not("image_url", "is", null);
  if (list.figure === "no") q = q.is("image_url", null);
  for (const key of ["domain", "source_pdf"] as const) {
    const value = list[key];
    if (value) q = value === NONE ? q.is(key, null) : q.eq(key, value);
  }
  return q as unknown as Q;
}

export async function selectQuestionPage(list: QuestionList): Promise<QuestionPage> {
  const db = createAdminClient();
  const counted = await narrow(
    db.from("quiz_questions").select("id", { count: "exact", head: true }),
    list
  );
  if (counted.error) throw counted.error;
  const total = counted.count ?? 0;
  const { page, pages, from, to } = pageAt(total, list.page);
  if (total === 0) return { rows: [], total, page, pages, from };
  const { data, error } = await narrow(
    db.from("quiz_questions").select("*, answer_choices(*)"),
    list
  )
    .order("source_pdf", { ascending: true })
    .order("source_page", { ascending: true })
    // questions of one page of a file have no order of their own: without this, one could show on two pages
    .order("id", { ascending: true })
    .range(from, to);
  if (error) throw error;
  const found = (data ?? []) as BankQuestion[];
  const said = await verdicts(found.flatMap((q) => (q.origin === "generated" ? [q.id] : [])));
  const rows = found.map((q) => (said.has(q.id) ? { ...q, verdict: said.get(q.id) } : q));
  return { rows, total, page, pages, from };
}

/** What the founder said of each generated question he read. */
async function verdicts(ids: readonly string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data, error } = await adb()
    .from("generated_question_reviews")
    .select("question_id, verdict")
    .in("question_id", [...ids]);
  if (error) throw error;
  return new Map(
    ((data ?? []) as { question_id: string; verdict: string }[]).map((r) => [
      r.question_id,
      r.verdict,
    ])
  );
}

/** The skill of each of these questions, by its name, as every admin page shows it: the one practice goes by, or while
 *  it has none the one it was imported with. One with neither is left out. */
export async function skillNames(ids: readonly string[]): Promise<Map<string, string>> {
  const read = <T>(table: string, columns: string, key: string, of: readonly string[]) =>
    readByIds<T>(of, async (some) => {
      const { data, error } = await adb()
        .from(table)
        .select(columns)
        .in(key, [...some]);
      if (error) throw error;
      return (data ?? []) as T[];
    });
  const tags = await read<{ question_id: string; skill_id: string }>(
    "question_skills72",
    "question_id, skill_id",
    "question_id",
    ids
  );
  const names = new Map(
    tags.map((t) => [t.question_id, skill72(t.skill_id)?.name ?? t.skill_id] as const)
  );
  const bare = ids.filter((id) => !names.has(id));
  for (const q of await read<{ id: string; concept_slug: string | null }>(
    "quiz_questions",
    "id, concept_slug",
    "id",
    bare
  ))
    if (q.concept_slug) names.set(q.id, labelFromSlug(q.concept_slug));
  return names;
}
