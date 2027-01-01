/* Server only. Reads the words of a quiz's questions (run-cards.ts), each as it was when the quiz was
   started: public.questions_as_asked, migration 20270101010000_question_past.sql. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import type { RunRecord } from "./run-types";
import { fromSaved, isRead, withWords, type RunCard, type RunQuestion } from "./run-cards";

/** The most asked for in one request. */
const AT_ONCE = 100;

type Asked = { question: RunCard; at: string };

/** Each card's question with its words; undefined for one the bank no longer has. */
async function readWords(
  asked: readonly Asked[],
  db: SupabaseClient
): Promise<(CatalogDeliverySnapshot | undefined)[]> {
  const out: (CatalogDeliverySnapshot | undefined)[] = new Array(asked.length);
  const pages: Promise<void>[] = [];
  for (let from = 0; from < asked.length; from += AT_ONCE) {
    const page = asked.slice(from, from + AT_ONCE);
    pages.push(
      (async () => {
        const { data, error } = await db.rpc("questions_as_asked", {
          p_ids: page.map((a) => a.question.card.q),
          p_times: page.map((a) => a.at),
        });
        if (error) throw new Error("Saved questions could not be loaded");
        for (const { n, question } of (data ?? []) as {
          n: number;
          question: QuizQuestionWithChoices;
        }[])
          out[from + n - 1] = withWords(page[n - 1].question, question);
      })()
    );
  }
  await Promise.all(pages);
  return out;
}

/** The run with the words of these questions, or of all of them. One read already is not read again; one
 *  that is gone from the bank is left out, as a copy that was not there always was. */
export async function withQuestions(
  run: RunRecord,
  ids?: Iterable<string>,
  db?: SupabaseClient
): Promise<RunRecord> {
  const wanted = ids && new Set(ids);
  const unread = run.snapshots.filter(
    (q): q is RunCard => !isRead(q) && (!wanted || wanted.has(q.binding.questionId))
  );
  if (!unread.length) return run;
  const words = await readWords(
    unread.map((question) => ({ question, at: run.startedAt })),
    db ?? (createAdminClient() as unknown as SupabaseClient)
  );
  const read = new Map<RunQuestion, CatalogDeliverySnapshot | undefined>(
    unread.map((q, i) => [q, words[i]])
  );
  return {
    ...run,
    snapshots: run.snapshots.flatMap((q) => {
      const now = read.has(q) ? read.get(q) : q;
      return now ? [now] : [];
    }),
  };
}

/** One question of a run with its words, or null when it is not in the run. */
export async function questionOf(
  run: RunRecord,
  questionId: string,
  db?: SupabaseClient
): Promise<CatalogDeliverySnapshot | null> {
  const now = await withQuestions(run, [questionId], db);
  const question = now.snapshots.find((q) => q.student?.id === questionId);
  return question && isRead(question) ? question : null;
}

/** For a list of runs read with their own rows (`snapshots`: whole copies, or cards): the same rows, every
 *  card with its words, in as few reads as it takes. */
export async function readAllWords<R extends { snapshots: unknown; started_at: string }>(
  db: SupabaseClient,
  rows: readonly R[]
): Promise<(Omit<R, "snapshots"> & { snapshots: CatalogDeliverySnapshot[] })[]> {
  const parsed = rows.map((r) => fromSaved(Array.isArray(r.snapshots) ? r.snapshots : []));
  const asked = parsed.flatMap((questions, i) =>
    questions.flatMap((question): Asked[] =>
      isRead(question) ? [] : [{ question, at: rows[i].started_at }]
    )
  );
  const words = asked.length ? await readWords(asked, db) : [];
  const read = new Map(asked.map((a, i) => [a.question as RunQuestion, words[i]]));
  return rows.map((r, i) => ({
    ...r,
    snapshots: parsed[i].flatMap((q) => {
      const now = read.has(q) ? read.get(q) : q;
      return now ? [now as CatalogDeliverySnapshot] : [];
    }),
  }));
}
