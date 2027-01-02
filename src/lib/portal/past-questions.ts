/*
 * What the past questions being looked at say: their words, choices, key, figure and explanation, and which
 * choice was given. The student's own Mistake Log is sent its list without them (mistakes.ts, `light`) and asks
 * for the ones it draws. Each is named as the log names it, "<sitting>:<place>", and is read only from that
 * student's own answers, under the log's own rules: a full-length exam only once it is finished. Together the
 * two give exactly what the whole list gives a tutor (past-questions.test.ts).
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Words } from "@/app/dashboard/student/_portal/mistakeLogData";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import { MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import { servableOnly } from "@/lib/generator/gate";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { wordsAsked } from "./mistake-sample";
import { readAllWords } from "@/lib/assembler/run-questions";
import { frozen, fromBank, modeOfRun, questionsOfRow, shuffled } from "./mistakes";

/** By the id each was named by. */
export type PastQuestions = Record<string, Words>;

const NAMED =
  /^(?:([rce]):([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})|d:(\d{4}-\d{2}-\d{2})):(\d{1,4})$/;
type Kind = "r" | "c" | "e" | "d";

type Row = { question_id: string; student_answer: string; ordinal: number };
/** An answer that was asked for, and what its question is drawn from. */
type Found = { id: string; sitting: string; answer: Row; seed?: string };

export async function readPastQuestions(
  db: SupabaseClient,
  clerkId: string,
  ids: readonly string[]
): Promise<PastQuestions> {
  const wanted = new Set(ids);
  const sittings: Record<Kind, Set<string>> = {
    r: new Set(),
    c: new Set(),
    e: new Set(),
    d: new Set(),
  };
  for (const id of ids) {
    const [, kind, sitting, day] = NAMED.exec(id) ?? [];
    if (kind) sittings[kind as Kind].add(sitting);
    else if (day) sittings.d.add(day);
  }
  const read = async <T>(
    of: Set<string>,
    q: (list: string[]) => PromiseLike<{ data: unknown; error: { message: string } | null }>
  ): Promise<T[]> => {
    if (!of.size) return [];
    const { data, error } = await q([...of]);
    if (error) throw new Error(error.message);
    return (data ?? []) as T[];
  };
  const [runRows, sessions, exams, days] = await Promise.all([
    read<{
      id: string;
      kind: string;
      scope: string | null;
      form: { play?: { mode?: string } } | null;
      snapshots: unknown;
      cards?: unknown;
      started_at: string;
      quiz_run_responses: Row[] | null;
    }>(sittings.r, (list) =>
      db
        .from("quiz_runs")
        .select(
          "id, kind, scope, form, started_at, snapshots:answered_snapshots, cards:answered_cards, quiz_run_responses(question_id, student_answer, ordinal)"
        )
        .eq("student_id", clerkId)
        .in("id", list)
    ),
    read<{
      id: string;
      snapshots: CatalogDeliverySnapshot[] | null;
      catalog_practice_responses: Row[] | null;
    }>(sittings.c, (list) =>
      db
        .from("catalog_practice_sessions")
        .select(
          "id, snapshots:answered_snapshots, catalog_practice_responses(question_id, student_answer, ordinal)"
        )
        .eq("student_id", clerkId)
        .in("id", list)
    ),
    read<{
      id: string;
      exam_responses:
        | { question_id: string; module: ModuleKey; position: number; answer: string | null }[]
        | null;
    }>(sittings.e, (list) =>
      db
        .from("exam_sittings")
        .select("id, exam_responses(question_id, module, position, answer)")
        .eq("student_id", clerkId)
        // an exam being taken never shows an answer
        .not("completed_at", "is", null)
        .in("id", list)
    ),
    read<{ day: string; subject: string; question_id: string; student_answer: string }>(
      sittings.d,
      (list) =>
        db
          .from("daily_challenge_answers")
          .select("day, subject, question_id, student_answer")
          .eq("student_id", clerkId)
          .in("day", list)
    ),
  ]);

  // only the questions asked for: an opened mistake never reads the rest of its quiz
  const runs = await readAllWords(
    db,
    runRows.map((r) => {
      const asked = (r.quiz_run_responses ?? []).filter((a) =>
        wanted.has(`r:${r.id}:${a.ordinal}`)
      );
      const ids = new Set(asked.map((a) => a.question_id));
      const row = questionsOfRow(r);
      const idOf = (x: unknown) =>
        (x as { q?: string }).q ?? (x as { student?: { id?: string } }).student?.id ?? "";
      return { ...row, snapshots: row.snapshots.filter((x) => ids.has(idOf(x))) };
    })
  );
  const seed = seedOf(clerkId);
  const found: Found[] = [];
  const add = (kind: Kind, sitting: string, answers: readonly Row[], by?: string) => {
    for (const answer of answers) {
      const id = `${kind}:${sitting}:${answer.ordinal}`;
      if (wanted.has(id)) found.push({ id, sitting, answer, seed: by });
    }
  };
  for (const r of runs)
    if (modeOfRun(r.kind, r.form))
      add("r", r.id, r.quiz_run_responses ?? [], shuffled(r) ? seed : undefined);
  for (const s of sessions) add("c", s.id, s.catalog_practice_responses ?? []);
  for (const x of exams)
    add(
      "e",
      x.id,
      (x.exam_responses ?? []).map((a) => ({
        question_id: a.question_id,
        student_answer: a.answer ?? "",
        ordinal: MODULE_ORDER.indexOf(a.module) * 100 + a.position,
      }))
    );
  for (const d of days) add("d", d.day, [{ ...d, ordinal: d.subject === "reading" ? 0 : 1 }], seed);
  if (!found.length) return {};

  // the copy its own session kept is used first; one with none is read from the bank as it is now
  const copies = new Map<string, CatalogDeliverySnapshot>();
  for (const s of [...runs, ...sessions])
    for (const copy of (s.snapshots ?? []).filter(frozen))
      copies.set(`${s.id} ${copy.student.id}`, copy);
  const copyOf = (f: Found) => copies.get(`${f.sitting} ${f.answer.question_id}`);
  const missing = new Set(found.filter((f) => !copyOf(f)).map((f) => f.answer.question_id));
  const bank = new Map(
    (
      await read<QuizQuestionWithChoices>(missing, (list) =>
        servableOnly(db.from("quiz_questions").select("*, answer_choices(*)").in("id", list))
      )
    ).map((q) => [q.id, fromBank(q)])
  );
  return Object.fromEntries(
    found.flatMap((f) => {
      const snap = copyOf(f) ?? bank.get(f.answer.question_id);
      return snap ? [[f.id, wordsAsked(snap, f.answer.student_answer, f.seed)]] : [];
    })
  );
}
