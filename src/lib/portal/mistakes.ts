/*
 * The Mistake Log's sittings for a real student: each practice session, quiz run, finished full-length
 * exam (founder, 2026-12-24) and day's Challenge (founder, 2026-12-28), newest first,
 * with every question as it was asked (the frozen copy each session keeps), the student's answer,
 * the right answer and the explanation. Bookmarks and tutor flags come from
 * student_saved_questions, the quiz engine's own table.
 *
 * The newest sittings are sent until about MAX_QUESTIONS questions, so the page stays light.
 */
import "server-only";
import { servableOnly } from "@/lib/generator/gate";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CatalogDeliverySnapshot } from "@/lib/catalog-practice/delivery-contract";
import type { QuizQuestionWithChoices } from "@/types/quiz";
import { examName } from "@/lib/exams/placement";
import { MODULE_ORDER, type ModuleKey } from "@/lib/exams/plan";
import { EXAMS_PER_WEEK } from "@/lib/exams/start-rule";
import { creditOf } from "@/lib/subskills/map";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import type { Mode, RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import { MODES } from "@/app/dashboard/student/_portal/mistakeLogData";
import { activeSeconds } from "@/lib/student/progress";
import { skillOfSubSkill } from "./skill-bridge";
import { skill72 } from "@/lib/skills/ids72";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { letterIndex, sampleOf } from "./mistake-sample";
import { isExam } from "./still-missed";

export const MAX_QUESTIONS = 600;
/** The newest full-length exams sent, a week's worth. They are not counted among MAX_QUESTIONS: at 98
 *  questions each, a few exams would push the student's practice out of the log. */
export const MAX_EXAMS = EXAMS_PER_WEEK;

/** QUESTION_ORIGIN and the question's pool, which tells an exam's question (reviewed in a quiz run) from a
 *  practice one. */
const ORIGIN_AND_POOL = "quiz_questions(origin, pool, checks:generator->checks)";
const inExamPool = (a: Answer) => {
  const q = Array.isArray(a.quiz_questions) ? a.quiz_questions[0] : a.quiz_questions;
  const pool = (q as { pool?: string | null } | null | undefined)?.pool;
  return pool === "test" || pool === "tryout";
};

const KIND_MODE: Record<string, Mode> = {
  "daily-ten": "daily",
  "practice-set": "skill",
  "domain-quiz": "skill",
  "full-test": "exam",
  diagnostic: "check",
  "time-trial": "trial",
};

/** What a quiz run was, for the log. An endless run is saved as a practice set that carries
 *  `form.play.mode: "endless"` (src/lib/play/server/play-runs.ts): the log calls it Endless mode,
 *  not a skill set named after its first question (walk, 2026-12-01). So is a review of mistakes
 *  (`review`). Null: not shown in the log. */
export function modeOfRun(kind: string, form: { play?: { mode?: string } } | null): Mode | null {
  if (kind === "practice-set" && form?.play?.mode === "endless") return "endless";
  if (kind === "practice-set" && form?.play?.mode === "review") return "review";
  return KIND_MODE[kind] ?? null;
}

type Answer = {
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  response_time_seconds: number;
  answered_at: string;
  ordinal: number;
} & WithQuestionOrigin;
type Sitting = {
  id: string;
  mode: Mode;
  name: string;
  startedAt: string;
  snapshots: CatalogDeliverySnapshot[];
  answers: Answer[];
  catalogSkill: string | null;
  score?: number;
  /** What its choices were shuffled by. An exam and the older sets show a question's own order. */
  seed?: string;
};

const minutesOf = (iso: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return n("hour") * 60 + n("minute");
};

export async function loadSittings(
  db: SupabaseClient,
  clerkId: string,
  dayOf: (at: string) => number
): Promise<RealSitting[]> {
  return (await readSittings(db, clerkId))(dayOf);
}

/** Every read the Mistake Log needs, done first; the answer draws the sittings once the student's
 *  days are known (`dayOf`). Lets the portal start these reads before it knows them (speed pass,
 *  2026-12-03). */
/** Draws the sittings once the student's days are known; `failed` when a read failed. */
export type DrawSittings = ((dayOf: (at: string) => number) => RealSitting[]) & {
  failed: boolean;
};

export async function readSittings(db: SupabaseClient, clerkId: string): Promise<DrawSittings> {
  // a read that fails is kept, so the Mistake Log says it didn't load, never "Nothing yet"
  let failed = false;
  const safe = async <T>(q: PromiseLike<{ data: unknown; error: unknown }>) => {
    try {
      const { data, error } = await q;
      if (error || !data) failed = failed || !!error;
      return error || !data ? [] : (data as T[]);
    } catch {
      failed = true;
      return [];
    }
  };
  // only the frozen copies of answered questions (public.answered_snapshots, 20261204060000): a run
  // keeps a copy of every question it might ask, up to 400, and the log draws only those answered
  const [catalog, runs, saved, exams, challenges] = await Promise.all([
    safe<{
      id: string;
      skill_id: string;
      snapshots: CatalogDeliverySnapshot[];
      started_at: string;
      catalog_practice_responses: Answer[];
    }>(
      db
        .from("catalog_practice_sessions")
        .select(
          `id, skill_id, snapshots:answered_snapshots, started_at, catalog_practice_responses(question_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal, ${QUESTION_ORIGIN})`
        )
        .eq("student_id", clerkId)
        .order("started_at", { ascending: false })
        .limit(150)
    ),
    safe<{
      id: string;
      kind: string;
      form: { title?: string; play?: { mode?: string } } | null;
      snapshots: CatalogDeliverySnapshot[];
      started_at: string;
      result: { predicted?: { total: number } } | null;
      quiz_run_responses: (Answer & { skill_id: string })[];
    }>(
      db
        .from("quiz_runs")
        .select(
          `id, kind, form, snapshots:answered_snapshots, started_at, result, quiz_run_responses(question_id, skill_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal, ${ORIGIN_AND_POOL})`
        )
        .eq("student_id", clerkId)
        .order("started_at", { ascending: false })
        .limit(150)
    ),
    safe<{ question_id: string; source: string }>(
      db
        .from("student_saved_questions")
        .select("question_id, source")
        .eq("student_id", clerkId)
        .limit(5000)
    ),
    // finished ones only: an exam being taken never shows an answer
    safe<{
      id: string;
      form: number;
      started_at: string;
      total: number | null;
      exam_responses: {
        question_id: string;
        module: ModuleKey;
        position: number;
        answer: string | null;
        is_correct: boolean | null;
        seconds: number;
      }[];
    }>(
      db
        .from("exam_sittings")
        .select(
          "id, form, started_at, total:result->total, exam_responses(question_id, module, position, answer, is_correct, seconds)"
        )
        .eq("student_id", clerkId)
        .not("completed_at", "is", null)
        .order("started_at", { ascending: false })
        .limit(MAX_EXAMS)
    ),
    // a row is a question the student has answered and seen explained: one still open today has none
    safe<ChallengeAnswer>(
      db
        .from("daily_challenge_answers")
        .select(
          `day, subject, question_id, student_answer, is_correct, answered_at, active_ms, ${ORIGIN_AND_POOL}`
        )
        .eq("student_id", clerkId)
        .order("day", { ascending: false })
        .limit(150)
    ),
  ]);
  const marks = new Map(saved.map((s) => [s.question_id, s.source]));

  const seed = seedOf(clerkId);

  const all: Sitting[] = [
    ...catalog.map((c) => ({
      id: `c:${c.id}`,
      mode: "skill" as Mode,
      name: "",
      startedAt: c.started_at,
      snapshots: c.snapshots ?? [],
      answers: c.catalog_practice_responses ?? [],
      catalogSkill: c.skill_id,
    })),
    ...runs
      .filter((r) => modeOfRun(r.kind, r.form))
      .map((r) => ({
        id: `r:${r.id}`,
        mode: modeOfRun(r.kind, r.form)!,
        name: r.kind === "domain-quiz" ? (r.form?.title ?? "") : "",
        startedAt: r.started_at,
        snapshots: r.snapshots ?? [],
        answers: r.quiz_run_responses ?? [],
        catalogSkill: null,
        score: r.result?.predicted?.total,
        // the portal's own runs carry `play`, and its player shuffles them (play/RunPlay.tsx)
        seed: r.form?.play ? seed : undefined,
      })),
    ...exams.map((x) => ({
      id: `e:${x.id}`,
      mode: "exam" as Mode,
      name: examName(x.form),
      startedAt: x.started_at,
      snapshots: [],
      answers: (x.exam_responses ?? []).map((a) => ({
        question_id: a.question_id,
        student_answer: a.answer ?? "",
        is_correct: a.is_correct === true,
        response_time_seconds: a.seconds,
        answered_at: x.started_at,
        ordinal: MODULE_ORDER.indexOf(a.module) * 100 + a.position,
      })),
      catalogSkill: null,
      score: x.total ?? undefined,
    })),
    ...challengeSittings(challenges).map((s) => ({ ...s, seed })),
  ]
    .filter((s) => s.answers.length > 0)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));

  // A session's frozen copy of its questions is used first; a question without one (older and
  // seeded sessions) is read from the bank as it is now.
  const frozen = (x: unknown): x is CatalogDeliverySnapshot =>
    !!x && typeof x === "object" && "student" in x && "answer" in x;
  const missing = new Set<string>();
  for (const s of all) {
    const have = new Set(s.snapshots.filter(frozen).map((x) => x.student.id));
    for (const a of s.answers) if (!have.has(a.question_id)) missing.add(a.question_id);
  }
  const bank = new Map<string, CatalogDeliverySnapshot>();
  const ids = [...missing];
  const pages: string[][] = [];
  for (let i = 0; i < ids.length && i < 2000; i += 200) pages.push(ids.slice(i, i + 200));
  // the bank's copies and the skill tags are read together, each a page at a time all at once
  const [found, tagOf] = await Promise.all([
    Promise.all(
      pages.map((page) =>
        safe<QuizQuestionWithChoices>(
          // the bank's copy only for a question the gate allows (src/lib/generator/gate.ts)
          servableOnly(db.from("quiz_questions").select("*, answer_choices(*)").in("id", page))
        )
      )
    ),
    // which of the skills each answered question is tagged with (the bank's real tags); the old
    // sub-skill bridge only for a question with no tag yet. A variant is filed by its real
    // question's tag; its origin came on the sittings' read (variant-source.ts)
    loadSkill72OfQuestions(db, [...new Set(all.flatMap((s) => s.answers.map(sourceOfAnswer)))]),
  ]);
  for (const q of found.flat()) bank.set(q.id, fromBank(q));
  return Object.assign(
    (dayOf: (at: string) => number) => drawSittings(all, bank, tagOf, marks, dayOf),
    {
      failed,
    }
  );
}

type ChallengeAnswer = {
  day: string;
  subject: "math" | "reading";
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  answered_at: string;
  active_ms: number | null;
} & WithQuestionOrigin;

/** A day's Challenge is one sitting: its two questions, Reading and Writing first, as it asks them. */
function challengeSittings(rows: readonly ChallengeAnswer[]): Sitting[] {
  const days = new Map<string, ChallengeAnswer[]>();
  for (const r of rows) days.set(r.day, [...(days.get(r.day) ?? []), r]);
  return [...days].map(([day, answers]) => ({
    id: `d:${day}`,
    mode: "challenge",
    name: "",
    startedAt: answers.map((a) => a.answered_at).sort()[0],
    snapshots: [],
    answers: answers.map(({ active_ms, subject, ...a }) => ({
      ...a,
      response_time_seconds: Math.round(activeSeconds((active_ms ?? 0) / 1000)),
      ordinal: subject === "reading" ? 0 : 1,
    })),
    catalogSkill: null,
  }));
}

/** The sittings as the Mistake Log draws them, newest first, at most MAX_QUESTIONS questions. */
function drawSittings(
  all: readonly Sitting[],
  bank: ReadonlyMap<string, CatalogDeliverySnapshot>,
  tagOf: ReadonlyMap<string, string>,
  marks: ReadonlyMap<string, string>,
  dayOf: (at: string) => number
): RealSitting[] {
  const frozen = (x: unknown): x is CatalogDeliverySnapshot =>
    !!x && typeof x === "object" && "student" in x && "answer" in x;
  const out: RealSitting[] = [];
  let sent = 0;
  for (const s of all) {
    if (sent >= MAX_QUESTIONS && !isExam(s.id)) continue;
    const snaps = new Map(s.snapshots.filter(frozen).map((x) => [x.student.id, x]));
    const asked: RealSitting["asked"] = [];
    for (const a of [...s.answers].sort((x, y) => x.ordinal - y.ordinal)) {
      const snap = snaps.get(a.question_id) ?? bank.get(a.question_id);
      if (!snap) continue;
      const catalogSkill = snap.binding?.catalogSkillId ?? s.catalogSkill ?? "";
      const source = sourceOfAnswer(a);
      const skill =
        tagOf.get(source) ??
        skill72(skillOfSubSkill(creditOf(a.question_id, source, catalogSkill).subSkillId) ?? "")
          ?.name;
      if (!skill) continue;
      const sample = sampleOf(snap, a.student_answer, s.seed);
      const mark = marks.get(a.question_id);
      asked.push({
        id: `${s.id}:${a.ordinal}`,
        questionId: a.question_id,
        kept: snaps.has(a.question_id),
        skill,
        right: a.is_correct,
        seconds: a.response_time_seconds,
        picked: sample.typed
          ? -1
          : sample.choices.length
            ? letterIndex(snap, a.student_answer, s.seed)
            : -1,
        sample,
        bookmarked: mark !== undefined,
        flagged: mark === "tutor_flag",
        ...(isExam(s.id) || inExamPool(a) ? { exam: true as const } : {}),
      });
    }
    if (!asked.length) continue;
    if (!isExam(s.id)) sent += asked.length;
    const name =
      s.mode === "skill"
        ? s.name || asked[0].skill
        : s.name && isExam(s.id)
          ? s.name
          : MODES[s.mode];
    out.push({
      id: s.id,
      day: dayOf(s.startedAt),
      mode: s.mode,
      name,
      at: minutesOf(s.startedAt),
      score: s.score,
      ...(s.seed ? { seed: s.seed } : {}),
      asked,
    });
  }
  // the full tests from before the numbered exams have no number of their own: they count up from the first
  const exams = out.filter((s) => s.mode === "exam" && !isExam(s.id)).reverse();
  exams.forEach((s, i) => (s.name = `${MODES.exam} ${i + 1}`));
  return out;
}

/** A question read from the bank, in the frozen copy's shape (only what the log reads). */
export function fromBank(q: QuizQuestionWithChoices): CatalogDeliverySnapshot {
  return {
    student: { ...q, answer_choices: q.answer_choices ?? [] },
    answer: { correctAnswer: q.correct_answer },
    review: {
      explanation_text: q.explanation_text,
      explanation_per_choice: q.explanation_per_choice,
      explanation_figure: q.explanation_figure,
      explanation_parts: q.explanation_parts,
      desmos_strategy: q.desmos_strategy,
    },
  } as unknown as CatalogDeliverySnapshot;
}
