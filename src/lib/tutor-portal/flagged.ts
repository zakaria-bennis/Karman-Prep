// The questions a student flagged for their tutor and nobody has answered, each drawn as the Mistake
// Log draws one (src/lib/portal/mistakes.ts) with what the student had picked, however long ago they
// met it. Server only; the caller has checked the tutor may see this student.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MODES, type Asked, type Mode } from "@/app/dashboard/student/_portal/mistakeLogData";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { examName } from "@/lib/exams/placement";
import type { ModuleKey } from "@/lib/exams/plan";
import { servableOnly } from "@/lib/generator/gate";
import { isClassScope } from "@/lib/play/class-scope";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { letterIndex, sampleOf } from "@/lib/portal/mistake-sample";
import { fromBank, modeOfRun } from "@/lib/portal/mistakes";
import { activeSeconds } from "@/lib/student/progress";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import type { StudentView } from "./types";

const MOST = 20;
const MODULE: Record<ModuleKey, 1 | 2> = { rw1: 1, rw2: 2, m1: 1, m2: 2 };

/** One answer the student gave, wherever it was. */
type Given = {
  questionId: string;
  answer: string;
  right: boolean;
  seconds: number;
  at: string;
  /** Its choices were shuffled for the student: the portal's own quizzes and the Challenge. */
  shuffled: boolean;
  from: { mode: Mode; sessionName: string; number: number };
  place?: Asked["place"];
};

const fromIn = (mode: Mode, ordinal: number, sessionName = MODES[mode]) => ({
  mode,
  sessionName,
  number: ordinal + 1,
});

/** The student's last answer to each of these questions: in a quiz, in the Challenge, in a full-length exam
 *  they have finished (one still being taken is never read), or in one of the older skill sets. Four small
 *  reads that leave together; one that fails is left out. */
async function latestAnswers(
  db: SupabaseClient,
  clerkId: string,
  ids: string[]
): Promise<Map<string, Given>> {
  const read = async <T>(
    q: PromiseLike<{ data: unknown; error: { message: string } | null }>,
    given: (row: T) => Given
  ): Promise<Given[]> => {
    const { data, error } = await q;
    if (error) console.error("[tutor] a flagged question's answers not read:", error.message);
    return ((data ?? []) as T[]).map(given);
  };
  type Run = { kind: string; scope: string | null; play: string | null };
  type Response = {
    question_id: string;
    student_answer: string | null;
    is_correct: boolean;
    response_time_seconds: number | null;
    answered_at: string;
    ordinal: number;
  };
  const ofResponse = (r: Response) => ({
    questionId: r.question_id,
    answer: r.student_answer ?? "",
    right: r.is_correct,
    seconds: r.response_time_seconds ?? 0,
    at: r.answered_at,
  });
  const RESPONSE =
    "question_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal";
  const all = await Promise.all([
    read<Response & { quiz_runs: Run | null }>(
      db
        .from("quiz_run_responses")
        .select(`${RESPONSE}, quiz_runs(kind, scope, play:form->play->>mode)`)
        .eq("student_id", clerkId)
        .in("question_id", ids)
        .order("answered_at", { ascending: false })
        .limit(200),
      (r) => {
        const play = r.quiz_runs?.play ?? null;
        const form = play ? { play: { mode: play } } : null;
        const mode = modeOfRun(r.quiz_runs?.kind ?? "", form) ?? "skill";
        return {
          ...ofResponse(r),
          shuffled: !!play && !isClassScope(r.quiz_runs?.scope),
          from: fromIn(mode, r.ordinal),
        };
      }
    ),
    read<{
      subject: string;
      question_id: string;
      student_answer: string;
      is_correct: boolean;
      answered_at: string;
      active_ms: number | null;
    }>(
      db
        .from("daily_challenge_answers")
        .select("subject, question_id, student_answer, is_correct, answered_at, active_ms")
        .eq("student_id", clerkId)
        .in("question_id", ids)
        .order("answered_at", { ascending: false })
        .limit(200),
      (r) => ({
        questionId: r.question_id,
        answer: r.student_answer,
        right: r.is_correct,
        seconds: Math.round(activeSeconds((r.active_ms ?? 0) / 1000)),
        at: r.answered_at,
        shuffled: true,
        // Reading and Writing is asked first
        from: fromIn("challenge", r.subject === "reading" ? 0 : 1),
      })
    ),
    read<{
      question_id: string;
      module: ModuleKey;
      position: number;
      answer: string | null;
      is_correct: boolean | null;
      seconds: number;
      exam_sittings: { form: number; completed_at: string };
    }>(
      db
        .from("exam_responses")
        .select(
          "question_id, module, position, answer, is_correct, seconds, exam_sittings!inner(form, completed_at)"
        )
        .eq("student_id", clerkId)
        .in("question_id", ids)
        .not("exam_sittings.completed_at", "is", null)
        .limit(200),
      (r) => ({
        questionId: r.question_id,
        answer: r.answer ?? "",
        right: r.is_correct === true,
        seconds: r.seconds,
        at: r.exam_sittings.completed_at,
        shuffled: false,
        from: fromIn("exam", r.position, examName(r.exam_sittings.form)),
        place: { module: MODULE[r.module], number: r.position + 1 },
      })
    ),
    read<Response>(
      db
        .from("catalog_practice_responses")
        .select(RESPONSE)
        .eq("student_id", clerkId)
        .in("question_id", ids)
        .order("answered_at", { ascending: false })
        .limit(200),
      (r) => ({ ...ofResponse(r), shuffled: false, from: fromIn("skill", r.ordinal) })
    ),
  ]);
  const latest = new Map<string, Given>();
  for (const g of all.flat()) {
    const known = latest.get(g.questionId);
    if (!known || Date.parse(g.at) > Date.parse(known.at)) latest.set(g.questionId, g);
  }
  return latest;
}

/** Never throws: a read that fails lists nothing, and the page opens. */
export async function loadFlagged(
  db: SupabaseClient,
  who: { clerkId: string; userId: string }
): Promise<StudentView["flagged"]> {
  try {
    const { data, error } = await db
      .from("flagged_questions")
      .select("id, question_id, flag_note, created_at")
      .eq("student_id", who.clerkId)
      .eq("resolved", false)
      .neq("node_id", "problem-report")
      .order("created_at", { ascending: false })
      .limit(MOST);
    if (error) throw error;
    const flags = (data ?? []) as {
      id: string;
      question_id: string;
      flag_note: string | null;
      created_at: string;
    }[];
    if (flags.length === 0) return [];
    const ids = [...new Set(flags.map((f) => f.question_id))];
    const [bank, tags, latest] = await Promise.all([
      servableOnly(db.from("quiz_questions").select("*, answer_choices(*)").in("id", ids)),
      loadSkill72OfQuestions(db, ids),
      latestAnswers(db, who.clerkId, ids),
    ]);
    if (bank.error) throw bank.error;
    const questions = new Map(
      ((bank.data ?? []) as unknown as QuizQuestionWithChoices[]).map((q) => [q.id, q])
    );
    return flags.map((f) => {
      const flag = {
        id: f.id,
        questionId: f.question_id,
        studentId: who.userId,
        note: f.flag_note,
        at: f.created_at,
      };
      const q = questions.get(f.question_id);
      const skill = tags.get(f.question_id);
      if (!q || !skill) return { flag, from: null, question: null };
      const snap = fromBank(q);
      const last = latest.get(f.question_id);
      const answer = last?.answer ?? "";
      // in the order the student saw it, as in their own Mistake Log (portal/mistakes.ts)
      const seed = last?.shuffled ? seedOf(who.clerkId) : undefined;
      const sample = sampleOf(snap, answer, seed);
      return {
        flag,
        from: last?.from ?? null,
        question: {
          id: `flag ${f.id}`,
          questionId: f.question_id,
          skill,
          right: last?.right ?? false,
          seconds: last?.seconds ?? 0,
          ...(last?.place ? { place: last.place } : {}),
          picked: !sample.typed && answer ? letterIndex(snap, answer, seed) : -1,
          sample,
          bookmarked: true,
          flagged: true,
        },
      };
    });
  } catch (e) {
    console.error("[tutor] flagged questions could not be read:", (e as Error)?.message ?? e);
    return [];
  }
}
