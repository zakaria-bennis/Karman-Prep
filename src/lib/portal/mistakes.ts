/*
 * The Mistake Log's sittings for a real student: each practice session and quiz run, newest first,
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
import { creditOf } from "@/lib/subskills/map";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { tidyMathText as tidyMath } from "@/lib/quiz/tidy-math";
import type { Mode, RealSitting, Sample } from "@/app/dashboard/student/_portal/mistakeLogData";
import { MODES } from "@/app/dashboard/student/_portal/mistakeLogData";
import { skillOfSubSkill } from "./skill-bridge";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { drawnFigure, type QuestionFigure } from "@/lib/figures/question-figure";

export const MAX_QUESTIONS = 600;

const KIND_MODE: Record<string, Mode> = {
  "daily-ten": "daily",
  "practice-set": "skill",
  "domain-quiz": "skill",
  "full-test": "exam",
  diagnostic: "exam",
  "time-trial": "trial",
};

/** What a quiz run was, for the log. An endless run is saved as a practice set that carries
 *  `form.play.mode: "endless"` (src/lib/play/server/play-runs.ts): the log calls it Endless mode,
 *  not a skill set named after its first question (walk, 2026-12-01). Null: not shown in the log. */
export function modeOfRun(kind: string, form: { play?: { mode?: string } } | null): Mode | null {
  if (kind === "practice-set" && form?.play?.mode === "endless") return "endless";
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
};

/** A question as the Mistake Log shows it: one block of text, its choices, the key, the why. */
export function sampleOf(snap: CatalogDeliverySnapshot, given: string): Sample {
  const q = snap.student;
  const passage = [
    q.passage_intro,
    q.passage_a && `Text 1\n${q.passage_a}`,
    q.passage_b && `Text 2\n${q.passage_b}`,
    q.passage,
  ]
    .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
    .join("\n\n");
  const prompt = tidyMath([passage, q.question_text].filter(Boolean).join("\n\n"));
  const choices = [...(q.answer_choices ?? [])].sort((a, b) => a.letter.localeCompare(b.letter));
  const correct = snap.answer.correctAnswer;
  const why = tidyMath(snap.review.explanation_text ?? "");
  const figure = {
    ...figureOf(q, choices),
    ...(snap.review.explanation_figure != null
      ? { whyFigure: snap.review.explanation_figure }
      : {}),
  };
  if (choices.length === 0)
    return { prompt, choices: [], answer: -1, why, typed: { given, correct }, ...figure };
  return {
    prompt,
    choices: choices.map((c) => tidyMath(c.choice_text)),
    answer: choices.findIndex((c) => c.letter === correct),
    why,
    ...figure,
  };
}

/** The question's figure fields, only when it has a figure or figure or table choices to draw. */
function figureOf(
  q: CatalogDeliverySnapshot["student"],
  choices: CatalogDeliverySnapshot["student"]["answer_choices"]
): { figure?: QuestionFigure } {
  const drawnChoices = choices.some((c) => c.choice_table_data || c.choice_figure_spec != null);
  if (!drawnChoices && !drawnFigure(q)) return {};
  return {
    figure: {
      id: q.id,
      subject: q.subject,
      image_url: q.image_url,
      image_alt: q.image_alt,
      figure_kind: q.figure_kind,
      figure_table_data: q.figure_table_data,
      figure_chart_data: q.figure_chart_data,
      figure_geometry_data: q.figure_geometry_data,
      figure_svg: q.figure_svg,
      figure_spec: q.figure_spec,
      answer_choices: choices.map((c) => ({
        letter: c.letter,
        choice_text: c.choice_text,
        choice_table_data: c.choice_table_data,
        choice_figure_spec: c.choice_figure_spec,
      })),
    },
  };
}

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
  const [catalog, runs, saved] = await Promise.all([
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
          `id, kind, form, snapshots:answered_snapshots, started_at, result, quiz_run_responses(question_id, skill_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal, ${QUESTION_ORIGIN})`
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
  ]);
  const marks = new Map(saved.map((s) => [s.question_id, s.source]));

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
      })),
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
    // which of the 72 each answered question is tagged with (the bank's real tags); the old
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
    if (sent >= MAX_QUESTIONS) break;
    const snaps = new Map(s.snapshots.filter(frozen).map((x) => [x.student.id, x]));
    const asked: RealSitting["asked"] = [];
    for (const a of [...s.answers].sort((x, y) => x.ordinal - y.ordinal)) {
      const snap = snaps.get(a.question_id) ?? bank.get(a.question_id);
      if (!snap) continue;
      const catalogSkill = snap.binding?.catalogSkillId ?? s.catalogSkill ?? "";
      const source = sourceOfAnswer(a);
      const skill =
        tagOf.get(source) ??
        skillOfSubSkill(creditOf(a.question_id, source, catalogSkill).subSkillId);
      if (!skill) continue;
      const sample = sampleOf(snap, a.student_answer);
      const mark = marks.get(a.question_id);
      asked.push({
        id: `${s.id}:${a.ordinal}`,
        questionId: a.question_id,
        skill,
        right: a.is_correct,
        seconds: a.response_time_seconds,
        picked: sample.typed
          ? -1
          : sample.choices.length
            ? letterIndex(snap, a.student_answer)
            : -1,
        sample,
        bookmarked: mark !== undefined,
        flagged: mark === "tutor_flag",
      });
    }
    if (!asked.length) continue;
    sent += asked.length;
    const name =
      s.mode === "skill"
        ? s.name || asked[0].skill
        : s.mode === "exam"
          ? MODES.exam
          : MODES[s.mode];
    out.push({
      id: s.id,
      day: dayOf(s.startedAt),
      mode: s.mode,
      name,
      at: minutesOf(s.startedAt),
      score: s.score,
      asked,
    });
  }
  // a day's sittings are numbered as they were sat: exams count up from the first
  const exams = out.filter((s) => s.mode === "exam").reverse();
  exams.forEach((s, i) => (s.name = `${MODES.exam} ${i + 1}`));
  return out;
}

/** A question read from the bank, in the frozen copy's shape (only what the log reads). */
export function fromBank(q: QuizQuestionWithChoices): CatalogDeliverySnapshot {
  return {
    student: { ...q, answer_choices: q.answer_choices ?? [] },
    answer: { correctAnswer: q.correct_answer },
    review: { explanation_text: q.explanation_text, explanation_figure: q.explanation_figure },
  } as unknown as CatalogDeliverySnapshot;
}

export function letterIndex(snap: CatalogDeliverySnapshot, given: string): number {
  const letters = [...(snap.student.answer_choices ?? [])].map((c) => c.letter).sort();
  return letters.indexOf(given.trim().toUpperCase() as (typeof letters)[number]);
}
