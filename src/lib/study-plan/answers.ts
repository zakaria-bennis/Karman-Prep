import { safeTimeZone } from "@/lib/daily-ten/day";
import "server-only";
/*
 * What the study plan reads of a student's answers: every quiz, full-length exam and "Try one like it" of
 * the last weeks, each with its skill, its difficulty, its time against the usual time, the way to the answer (picks,
 * cross-outs) and its place in the sitting. student-profile/ turns them into a picture of the student.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sourceOfAnswer } from "@/lib/assembler/variant-source";
import { expectedSeconds } from "@/lib/exams/pacing";
import { keptPaceNorms } from "@/lib/exams/store";
import { servableOnly } from "@/lib/generator/gate";
import { IN_BANK, inBank, type BankState } from "@/lib/play/in-bank";
import { skills72Of } from "@/lib/play/server/pool72";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import { dayKey } from "@/lib/student/streak";
import type { ExamPath } from "@/lib/quiz/signals";
import type { Path, PlanAnswer } from "@/lib/student-profile/evidence";
import { VERY_QUICK } from "@/lib/student-profile/stories";
import { typedMistake } from "@/lib/student-profile/typed";

/** The newest answers are enough: a reading looks at a skill's last seventeen. */
const MOST = 1000;

type OneOf<T> = T | T[] | null | undefined;
/** PostgREST answers a foreign key's embed with one row; the typed client calls it a list. */
const one = <T>(x: OneOf<T>): T | undefined => (Array.isArray(x) ? x[0] : (x ?? undefined));

/** What a quiz or exam answer brings of its question: its key, and its tag among the 72. */
type Asked = {
  correct_answer: string;
  answer_format: string | null;
  question_skills72: OneOf<{ skill_id: string }>;
};
const ASKED = "correct_answer, answer_format, question_skills72(skill_id)";

/** A quiz's answers, as the plan reads them, with where each question came from (variant-source.ts). */
export const QUIZ_ANSWER = `run_id, ordinal, section_key, question_id, skill_id, difficulty, student_answer, is_correct, used_hint, response_time_seconds, answered_at, quiz_runs!inner(kind), quiz_questions(origin, checks:generator->checks, ${ASKED})`;
export type QuizRow = {
  run_id: string;
  ordinal: number;
  section_key: string;
  student_answer: string;
  quiz_runs: OneOf<{ kind: string }>;
  question_id: string;
  skill_id: string;
  difficulty: number;
  is_correct: boolean;
  used_hint: boolean;
  response_time_seconds: number;
  answered_at: string;
  quiz_questions?: (Asked & { origin?: string | null; checks?: unknown }) | null;
};
/** An exam's answers, as the plan reads them. */
export const EXAM_ANSWER = `sitting_id, module, position, question_id, answer, is_correct, seconds, trial, path, exam_sittings!inner(completed_at), quiz_questions(difficulty_level, ${ASKED})`;
export type ExamRow = {
  sitting_id: string;
  module: string;
  position: number;
  answer: string | null;
  path: ExamPath | null;
  question_id: string;
  is_correct: boolean | null;
  trial: boolean;
  seconds: number;
  exam_sittings: OneOf<{ completed_at: string }>;
  quiz_questions?: (Asked & { difficulty_level: number | null }) | null;
};
/** Which question a Challenge answer was given to, with what files it under its skill. */
export const CHALLENGE_QUESTION =
  "question_id, quiz_questions(origin, checks:generator->checks, question_skills72(skill_id))";
export type ChallengeAnswerRow = {
  question_id: string;
  is_correct: boolean;
  answered_at: string;
  quiz_questions?: {
    origin?: string | null;
    checks?: unknown;
    question_skills72: OneOf<{ skill_id: string }>;
  } | null;
};
type Signals = {
  run_id: string;
  question_id: string;
  active_ms: number;
  first_action_ms: number | null;
  picks: ExamPath["picks"];
  crossed: ExamPath["crossed"];
};
type RemixOf = { skill72: string; level?: number };
type RemixRow = {
  is_correct: boolean;
  answered_at: string;
  question_remixes: OneOf<RemixOf>;
};
/** A remix is about as hard as the question it came from, which is not read here; its level says how far off. */
const MIDDLE = 4;

/** The quizzes with a clock running. */
const TIMED = ["time-trial", "diagnostic"];

/** Newest first. A time trial or a level check handed in whole gives all its answers one time: the later place in the
 *  set is then the newer one. By time alone they came in whatever order the database had them, and the plan's reading
 *  of a skill changed between two openings with nothing new. */
const newestFirst = (a: QuizRow, b: QuizRow) =>
  Date.parse(b.answered_at) - Date.parse(a.answered_at) ||
  a.run_id.localeCompare(b.run_id) ||
  b.ordinal - a.ordinal;

/** What was picked, and what was left crossed out at the end. */
export function pathOf(kept: ExamPath): Path {
  const out = new Set<string>();
  for (const c of kept.crossed)
    if (c.on) out.add(c.choice);
    else out.delete(c.choice);
  return { firstMs: kept.firstMs, picks: kept.picks, crossed: [...out] };
}

export interface PlanAnswers {
  /** Newest first. */
  answers: PlanAnswer[];
  /** The skills with a quiz or Challenge question missed and not put right since. */
  toReview: string[];
  /** Any mistake at all still to put right, an exam's too and however old: what a review of everything asks
   *  (play/server/missed.ts). */
  mistakesLeft: boolean;
}

/** The student's quiz and exam answers where the caller reads them anyway (portal/student-rows.ts):
 *  every one, in any order. */
interface AnswerRows {
  quiz: Promise<readonly QuizRow[]>;
  exam: Promise<readonly ExamRow[]>;
  /** Only for the mistakes still to put right: who reads the answers alone leaves them out. */
  challenge?: Promise<readonly ChallengeAnswerRow[]>;
}

/** The plan's own read of them, the last weeks' only. */
function readAnswerRows(db: SupabaseClient, clerkId: string, since: string): AnswerRows {
  const all = async <T>(q: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as T[];
  };
  return {
    quiz: all<QuizRow>(
      db
        .from("quiz_run_responses")
        .select(QUIZ_ANSWER)
        .eq("student_id", clerkId)
        .gte("answered_at", since)
        .order("answered_at", { ascending: false })
        // a set handed in at once has one time for every answer: the same ones are read each time
        .order("run_id", { ascending: true })
        .order("ordinal", { ascending: false })
        .limit(MOST)
    ),
    exam: all<ExamRow>(
      db
        .from("exam_responses")
        .select(EXAM_ANSWER)
        .eq("student_id", clerkId)
        .gte("exam_sittings.completed_at", since)
        .eq("trial", false)
        .not("is_correct", "is", null)
        .order("sitting_id", { ascending: true })
        .order("module", { ascending: true })
        .order("position", { ascending: true })
        .limit(MOST)
    ),
  };
}

/** The rest the plan reads of a student's answers. */
function readExtras(db: SupabaseClient, clerkId: string, since: string) {
  return Promise.all([
    db
      .from("quiz_response_signals")
      .select("run_id, question_id, active_ms, first_action_ms, picks, crossed")
      .eq("student_id", clerkId)
      .gte("updated_at", since)
      .order("updated_at", { ascending: false })
      .order("run_id", { ascending: true })
      .order("question_id", { ascending: true })
      .limit(MOST),
    keptPaceNorms(),
    db
      .from("question_remix_tries")
      .select("is_correct, answered_at, question_remixes!inner(skill72, level)")
      .eq("student_id", clerkId)
      .gte("answered_at", since)
      .not("is_correct", "is", null)
      .order("answered_at", { ascending: false })
      .order("remix_id", { ascending: true })
      .limit(MOST),
  ]);
}

export async function loadPlanAnswers(
  db: SupabaseClient,
  clerkId: string,
  since: string,
  rows: AnswerRows = readAnswerRows(db, clerkId, since),
  /** The student's own time zone, by which an answer belongs to a day (student/own-day.ts); Central without it. */
  zoneRead: Promise<string | null | undefined> | null = null
): Promise<PlanAnswers> {
  const extras = readExtras(db, clerkId, since);
  extras.catch(() => undefined);
  const [quiz, exam, challenge, own] = await Promise.all([
    rows.quiz,
    rows.exam,
    rows.challenge ?? [],
    zoneRead,
  ]);
  const zone = safeTimeZone(own);
  const from = Date.parse(since);
  const finishedAt = (r: ExamRow) => one(r.exam_sittings)?.completed_at ?? "";
  const quizRows = quiz
    .filter((r) => Date.parse(r.answered_at) >= from)
    .sort(newestFirst)
    .slice(0, MOST);
  const examRows = exam
    .filter((r) => !r.trial && r.is_correct !== null && Date.parse(finishedAt(r)) >= from)
    // an exam's answers all carry the time it ended, so between them their order decides: as it was sat
    // (it was whatever order the database kept them in, which can change between two loads)
    // the newest exam comes first, so what is past the most read is the oldest exam's, never one module's
    .sort(
      (a, b) =>
        Date.parse(finishedAt(b)) - Date.parse(finishedAt(a)) ||
        a.sitting_id.localeCompare(b.sitting_id) ||
        a.module.localeCompare(b.module) ||
        a.position - b.position
    )
    .slice(0, MOST);
  const challengeRows = challenge.filter((r) => Date.parse(r.answered_at) >= from);
  const question = new Map<string, Asked & { difficulty_level?: number | null }>();
  for (const r of [...quizRows, ...examRows])
    if (r.quiz_questions)
      question.set(r.question_id, { ...question.get(r.question_id), ...r.quiz_questions });
  // each question's tag came with its answer; only a variant's real question is still to be read
  const skills = skills72Of(
    [
      ...quizRows.map((r) => ({
        questionId: r.question_id,
        catalogSkillId: r.skill_id,
        sourceId: sourceOfAnswer(r),
      })),
      ...examRows.map((r) => ({ questionId: r.question_id, catalogSkillId: "" })),
      // one a quiz asked too is filed there, by its catalog skill
      ...challengeRows
        .filter((r) => !question.has(r.question_id))
        .map((r) => ({
          questionId: r.question_id,
          catalogSkillId: "",
          sourceId: sourceOfAnswer(r),
        })),
    ],
    new Map(
      [...challengeRows.map((r) => [r.question_id, r.quiz_questions] as const), ...question].map(
        ([id, q]) => [id, one(q?.question_skills72)?.skill_id ?? null]
      )
    )
  );
  const left = missesLeft([
    ...[...quiz, ...challenge].map((r) => ({ ...r, at: r.answered_at })),
    ...exam.filter((r) => r.is_correct !== null).map((r) => ({ ...r, at: finishedAt(r) })),
  ]);
  // an exam's own questions can always be reviewed. Only the portal, which reads the Challenge, asks what is left
  const sat = new Set(exam.map((r) => r.question_id));
  const bank = rows.challenge
    ? outOfBank(
        db,
        left.filter((id) => !sat.has(id))
      )
    : new Set<string>();
  const [skillOf, [signals, norms, remixes], gone] = await Promise.all([skills, extras, bank]);
  // the page's own notes are extra: without them an answer is only right or wrong, and how long it took
  const noted = new Map(
    ((signals.data ?? []) as Signals[]).map((n) => [`${n.run_id}|${n.question_id}`, n])
  );

  const kept: (PlanAnswer & { at: string })[] = [];
  const add = (
    id: string,
    at: string,
    given: string | null,
    a: Pick<PlanAnswer, "difficulty" | "ok" | "seconds" | "path" | "sitting">
  ) => {
    const skillId = skillOf.get(id)?.id;
    if (!skillId) return;
    const q = question.get(id);
    const key = q?.correct_answer;
    const expected = expectedSeconds(skillId, a.difficulty, norms);
    const typed = q?.answer_format === "numeric_entry";
    const blank = !given?.trim();
    const first = a.path?.picks[0]?.choice;
    // a typed answer passes through "1" on the way to "12": only a choice picked and left is a change
    const moved = !typed && !blank && first !== undefined && first !== given;
    const mistake =
      typed && !a.ok && !blank && key
        ? typedMistake(given!, [key], a.seconds < expected * VERY_QUICK)
        : undefined;
    kept.push({
      ...a,
      at,
      skillId,
      questionId: id,
      day: dayKey(at, zone),
      expected,
      changed: moved && !a.ok && first === key,
      ...(moved && a.ok ? { mended: true } : {}),
      ...(typed ? { typed } : {}),
      ...(blank ? { blank } : {}),
      ...(mistake ? { mistake } : {}),
      ...(key ? { key } : {}),
    });
  };
  const held = (ids: readonly string[]) => {
    const n = new Map<string, number>();
    for (const id of ids) n.set(id, (n.get(id) ?? 0) + 1);
    return n;
  };
  const sectionOf = (r: QuizRow) => `${r.run_id}:${r.section_key}`;
  const moduleOf = (r: ExamRow) => `${r.sitting_id}:${r.module}`;
  const quizSize = held(quizRows.map(sectionOf));
  const examSize = held(examRows.map(moduleOf));
  // a run counts its places through all its sections; a section begins at its own first
  const begins = new Map<string, number>();
  for (const r of quizRows)
    begins.set(sectionOf(r), Math.min(begins.get(sectionOf(r)) ?? Infinity, r.ordinal));
  for (const r of quizRows) {
    const note = noted.get(`${r.run_id}|${r.question_id}`);
    const id = sectionOf(r);
    add(r.question_id, r.answered_at, r.student_answer, {
      difficulty: r.difficulty,
      // an answer got with a hint is not one they have yet
      ok: r.is_correct && !r.used_hint,
      // time away from the page is not time on the question
      seconds: note?.active_ms ? Math.round(note.active_ms / 1000) : r.response_time_seconds,
      ...(note
        ? {
            path: pathOf({
              firstMs: note.first_action_ms,
              picks: note.picks ?? [],
              crossed: note.crossed ?? [],
            }),
          }
        : {}),
      sitting: {
        id,
        place: r.ordinal - begins.get(id)!,
        of: quizSize.get(id)!,
        timed: TIMED.includes(one(r.quiz_runs)?.kind ?? ""),
      },
    });
  }
  for (const r of examRows) {
    add(r.question_id, finishedAt(r), r.answer, {
      difficulty: question.get(r.question_id)?.difficulty_level ?? 4,
      ok: r.is_correct === true,
      seconds: r.seconds,
      ...(r.path ? { path: pathOf(r.path) } : {}),
      sitting: {
        id: moduleOf(r),
        place: r.position,
        of: examSize.get(moduleOf(r))!,
        timed: true,
      },
    });
  }
  // a new question like one they missed, answered alone: the plainest sign of whether it is mended. It
  // keeps no time, so it is taken as an ordinary one. Without the table there are none
  for (const r of (remixes.data ?? []) as unknown as RemixRow[]) {
    const of = one(r.question_remixes);
    const skillId = currentSkillId(of?.skill72 ?? "");
    if (!of || !skill72(skillId)) continue;
    const difficulty = MIDDLE + (of.level ?? 0);
    const expected = expectedSeconds(skillId, difficulty, norms);
    kept.push({
      at: r.answered_at,
      day: dayKey(r.answered_at, zone),
      skillId,
      difficulty,
      ok: r.is_correct,
      seconds: expected,
      expected,
    });
  }
  kept.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  // newest first, so the first time a question is met is how it stands now
  const seen = new Set<string>();
  const toReview = new Set<string>();
  for (const r of [...quizRows, ...challengeRows].sort(
    (a, b) => Date.parse(b.answered_at) - Date.parse(a.answered_at)
  )) {
    if (seen.has(r.question_id)) continue;
    seen.add(r.question_id);
    const skill = skillOf.get(r.question_id);
    if (!r.is_correct && skill && !gone.has(r.question_id)) toReview.add(skill.id);
  }
  return { answers: kept, toReview: [...toReview], mistakesLeft: left.some((id) => !gone.has(id)) };
}

/** The questions whose latest answer was wrong, newest first. */
function missesLeft(
  answers: readonly { question_id: string; is_correct: boolean | null; at: string }[]
): string[] {
  const last = new Map<string, { at: number; ok: boolean }>();
  for (const a of answers) {
    const at = Date.parse(a.at);
    const known = last.get(a.question_id);
    if (!known || at > known.at) last.set(a.question_id, { at, ok: a.is_correct === true });
  }
  return [...last]
    .filter(([, a]) => !a.ok)
    .sort(([, a], [, b]) => b.at - a.at)
    .map(([id]) => id);
}

/** The read below; the client's own type is too deep for `servableOnly`. */
interface BankRead extends PromiseLike<{
  data: ({ id: string } & BankState)[] | null;
  error: unknown;
}> {
  eq(column: string, value: boolean): BankRead;
}

/** The most of them looked up: past that, some are surely still there. */
const LOOKED_UP = 100;

/** Of these, newest first, the ones no longer in the bank: a review cannot bring them back, so no task may wait
 *  for them. Ids that could not be read count as there. */
export async function outOfBank(
  db: SupabaseClient,
  ids: readonly string[],
  most = LOOKED_UP
): Promise<Set<string>> {
  const pages: string[][] = [];
  for (let i = 0; i < Math.min(ids.length, most); i += 200)
    pages.push(ids.slice(i, Math.min(i + 200, most)));
  const gone = await Promise.all(
    pages.map(async (asked) => {
      const { data, error } = await servableOnly(
        db.from("quiz_questions").select(`id, ${IN_BANK}`).in("id", asked) as unknown as BankRead
      );
      if (error) return [];
      const there = new Set((data ?? []).filter(inBank).map((q) => q.id));
      return asked.filter((id) => !there.has(id));
    })
  );
  return new Set(gone.flat());
}
