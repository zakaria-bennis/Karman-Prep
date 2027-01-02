/*
 * The Mistake Log's sittings for a real student: each practice session, quiz run, finished full-length
 * exam (founder, 2026-12-24) and day's Challenge (founder, 2026-12-28), newest first,
 * with every question as it was asked (the frozen copy each session keeps), the student's answer,
 * the right answer and the explanation. Bookmarks and tutor flags come from
 * student_saved_questions, the quiz engine's own table.
 *
 * They come a page at a time, the newest first: about MAX_QUESTIONS questions, so a page stays light however
 * long the student has practiced. `earlier` says where the next page starts, and the log asks for it
 * (sittings-actions.ts). The student's own page is sent the list alone (`light`), with no question's words: those
 * it draws it asks for (past-questions.ts), since in full they were 90% of the page. How many mistakes are left is never counted from a page: mistake-ledger.ts.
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
import { readAllWords } from "@/lib/assembler/run-questions";
import type { Mode, RealSitting } from "@/app/dashboard/student/_portal/mistakeLogData";
import { MODES } from "@/app/dashboard/student/_portal/mistakeLogData";
import { activeSeconds } from "@/lib/student/progress";
import { skillOfSubSkill } from "./skill-bridge";
import { currentSkillId, skill72 } from "@/lib/skills/ids72";
import { loadSkill72OfQuestions } from "@/lib/bank/skills72-read";
import { addDayKey } from "@/lib/dates/calendar-days";
import { dayKey } from "@/lib/student/streak";
import { DEFAULT_TIME_ZONE } from "@/lib/daily-ten/day";
import { isClassScope } from "@/lib/play/class-scope";
import { seedOf } from "@/lib/play/server/shuffle-seed";
import { wordsAsked } from "./mistake-sample";
import { isExam } from "./still-missed";

export const MAX_QUESTIONS = 600;
/** The sittings of one kind read for a page. */
const MOST = 150;
/** The full-length exams of a page, a week's worth. They are not counted among MAX_QUESTIONS: at 98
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

/** Whether a run's choices were shuffled for the student: the portal's own runs carry `play`, and its player
 *  shuffles them (play/RunPlay.tsx), but never work the whole class shares (play/class-scope.ts). */
export const shuffled = (run: { form: { play?: object } | null; scope: string | null }): boolean =>
  !!run.form?.play && !isClassScope(run.scope);

type Answer = {
  question_id: string;
  student_answer: string;
  is_correct: boolean;
  response_time_seconds: number;
  answered_at: string;
  ordinal: number;
  /** What the quiz asked it for (a run's answers say so). */
  skill_id?: string;
} & WithQuestionOrigin;
type Sitting = {
  id: string;
  mode: Mode;
  name: string;
  startedAt: string;
  snapshots: CatalogDeliverySnapshot[];
  answers: Answer[];
  catalogSkill: string | null;
  /** The skill a set was started for, by name. */
  setOn?: string;
  score?: number;
  /** What its choices were shuffled by. An exam and the older sets show a question's own order. */
  seed?: string;
};

const SET72 = "set72:";
/** The skill a set was started for. Its questions' own tags cannot say it: the bank may file a question under an
 *  older skill than the set it is asked in, and the skill's page then said "Last set: None yet" (gap G169,
 *  2026-12-30). */
const setOn = (scope: string | null) =>
  scope?.startsWith(SET72) ? skill72(currentSkillId(scope.slice(SET72.length)))?.name : undefined;

/** One a zone: making a formatter takes far longer than using it. */
const clocks = new Map<string, Intl.DateTimeFormat>();
const clockOf = (timeZone: string) => {
  let clock = clocks.get(timeZone);
  if (!clock) {
    clock = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    });
    clocks.set(timeZone, clock);
  }
  return clock;
};
const minutesOf = (iso: string, timeZone: string) => {
  const parts = clockOf(timeZone).formatToParts(new Date(iso));
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return n("hour") * 60 + n("minute");
};

export async function loadSittings(
  db: SupabaseClient,
  clerkId: string,
  dayOf: (at: string) => number
): Promise<RealSitting[]> {
  return (await readSittings(db, clerkId))(dayOf, DEFAULT_TIME_ZONE);
}

/** Where the sittings before a page start: each part's own moment, since a page holds few exams and many
 *  practice sittings. Null: that part has none earlier. */
export type Earlier = { practice: string | null; exams: string | null };

/** Every read the Mistake Log needs, done first; the answer draws the sittings once the student's
 *  days are known (`dayOf`). Lets the portal start these reads before it knows them (speed pass,
 *  2026-12-03). */
/** Draws the sittings once the student's days are known; `failed` when a read failed. */
export type DrawSittings = ((
  dayOf: (at: string) => number,
  /** The student's own time zone: the hour each sitting is shown at. */
  zone: string
) => RealSitting[]) & {
  failed: boolean;
  /** Where the sittings before these start; null when these are the first the student sat. */
  earlier: Earlier | null;
};

/** The newest sittings, or with `before` the ones that came before a page already sent. `light`: without the
 *  questions' words and which choice was given. */
export async function readSittings(
  db: SupabaseClient,
  clerkId: string,
  before?: Earlier,
  { light = false }: { light?: boolean } = {}
): Promise<DrawSittings> {
  // a read that fails is kept, so the Mistake Log says it didn't load, never "Nothing yet"
  let failed = false;
  const safe = async <T>(q: PromiseLike<{ data: unknown; error: unknown }> | false) => {
    if (!q) return [];
    try {
      const { data, error } = await q;
      if (error || !data) failed = failed || !!error;
      return error || !data ? [] : (data as T[]);
    } catch {
      failed = true;
      return [];
    }
  };
  // a part with none earlier is not read again
  const practiced = before?.practice !== null;
  // only the answered questions of each: whole for a page with words, and short (which question, which skill)
  // for the student's own list, which reads no words at all (public.answered_cards, 20270101010000)
  const runQuestions = light ? "answered_cards" : "answered_snapshots, cards:answered_cards";
  const [catalog, runRows, saved, sat, challenges] = await Promise.all([
    safe<{
      id: string;
      skill_id: string;
      snapshots: CatalogDeliverySnapshot[];
      started_at: string;
      catalog_practice_responses: Answer[];
    }>(
      practiced &&
        db
          .from("catalog_practice_sessions")
          .select(
            `id, skill_id, snapshots:answered_snapshots, started_at, catalog_practice_responses(question_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal, ${QUESTION_ORIGIN})`
          )
          .eq("student_id", clerkId)
          .lt("started_at", before?.practice ?? LATER)
          .order("started_at", { ascending: false })
          .limit(MOST)
    ),
    safe<{
      id: string;
      kind: string;
      scope: string | null;
      form: { title?: string; play?: { mode?: string } } | null;
      snapshots: unknown;
      cards?: unknown;
      started_at: string;
      result: { predicted?: { total: number } } | null;
      quiz_run_responses: (Answer & { skill_id: string })[];
    }>(
      practiced &&
        db
          .from("quiz_runs")
          .select(
            `id, kind, scope, form, snapshots:${runQuestions}, started_at, result, quiz_run_responses(question_id, skill_id, student_answer, is_correct, response_time_seconds, answered_at, ordinal, ${ORIGIN_AND_POOL})`
          )
          .eq("student_id", clerkId)
          .lt("started_at", before?.practice ?? LATER)
          .order("started_at", { ascending: false })
          .limit(MOST)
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
      before?.exams !== null &&
        db
          .from("exam_sittings")
          .select(
            "id, form, started_at, total:result->total, exam_responses(question_id, module, position, answer, is_correct, seconds)"
          )
          .eq("student_id", clerkId)
          .not("completed_at", "is", null)
          .lt("started_at", before?.exams ?? LATER)
          .order("started_at", { ascending: false })
          // one more than is sent tells whether there are earlier ones
          .limit(MAX_EXAMS + 1)
    ),
    // a row is a question the student has answered and seen explained: one still open today has none
    safe<ChallengeAnswer>(
      practiced &&
        db
          .from("daily_challenge_answers")
          .select(
            `day, subject, question_id, student_answer, is_correct, answered_at, active_ms, ${ORIGIN_AND_POOL}`
          )
          .eq("student_id", clerkId)
          // by day, a day wide: an answer from before 2026-12-18 may be filed a day ahead (progress-counted.ts)
          .lte("day", before?.practice ? addDayKey(dayKey(before.practice), 1) : LATER)
          .order("day", { ascending: false })
          .limit(MOST)
    ),
  ]);
  const runs = light
    ? runRows.map((r) => ({ ...r, snapshots: listed(r.snapshots) }))
    : await readAllWords(db, runRows.map(questionsOfRow)).catch(() => {
        failed = true;
        return [];
      });
  const exams = sat.slice(0, MAX_EXAMS);
  const marks = new Map(saved.map((s) => [s.question_id, s.source]));

  const seed = seedOf(clerkId);

  const worked: Sitting[] = [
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
        setOn: setOn(r.scope),
        score: r.result?.predicted?.total,
        seed: shuffled(r) ? seed : undefined,
      })),
    ...challengeSittings(challenges).map((s) => ({ ...s, seed })),
  ]
    .filter((s) => !before?.practice || Date.parse(s.startedAt) < Date.parse(before.practice))
    .sort(newestFirst);
  const reach = reachOf(worked, [
    catalog.length < MOST ? null : catalog.at(-1)!.started_at,
    runs.length < MOST ? null : runs.at(-1)!.started_at,
    // the last day read may be missing its other question: it goes with the next page
    challenges.length < MOST ? null : (challengeSittings(challenges).at(-2)?.startedAt ?? null),
  ]);
  const all: Sitting[] = [
    ...worked.filter((s) => !reach || Date.parse(s.startedAt) >= Date.parse(reach)),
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
  ]
    .filter((s) => s.answers.length > 0)
    .sort(newestFirst);

  const earlier: Earlier = {
    practice: reach,
    exams: sat.length > MAX_EXAMS ? exams.at(-1)!.started_at : null,
  };

  // A session's frozen copy of its questions is used first; a question without one (older and
  // seeded sessions) is read from the bank as it is now.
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
          servableOnly(
            db
              .from("quiz_questions")
              .select((light ? "id" : "*, answer_choices(*)") as "*, answer_choices(*)")
              .in("id", page)
          )
        )
      )
    ),
    // which of the skills each answered question is tagged with (the bank's real tags); the old
    // sub-skill bridge only for a question with no tag yet. A variant is filed by its real
    // question's tag; its origin came on the sittings' read (variant-source.ts)
    loadSkill72OfQuestions(db, [...new Set(all.flatMap((s) => s.answers.map(sourceOfAnswer)))]),
  ]);
  for (const q of found.flat()) bank.set(q.id, fromBank(q));
  // the full tests from before the numbered exams have no number of their own: they count up from the first
  const older = all.some((s) => s.mode === "exam" && !isExam(s.id))
    ? await safe<{ id: string }>(
        db
          .from("quiz_runs")
          .select("id")
          .eq("student_id", clerkId)
          .eq("kind", "full-test")
          .not("completed_at", "is", null)
          .order("started_at", { ascending: true })
          .limit(200)
      )
    : [];
  const numbers = new Map(older.map((r, i) => [`r:${r.id}`, `${MODES.exam} ${i + 1}`]));
  for (const s of all) s.name = numbers.get(s.id) ?? s.name;
  return Object.assign(
    (dayOf: (at: string) => number, zone: string) =>
      drawSittings(all, bank, tagOf, marks, dayOf, zone, light),
    { failed, earlier: earlier.practice || earlier.exams ? earlier : null }
  );
}

/** A run as read with both `answered_snapshots` and `answered_cards`: the whole copies of an older run, or a newer
 *  one's cards. */
export function questionsOfRow<R extends { snapshots: unknown; cards?: unknown }>(row: R) {
  const whole = (Array.isArray(row.snapshots) ? row.snapshots : []).filter(
    (x) => !!x && typeof x === "object"
  );
  const cards = Array.isArray(row.cards) ? row.cards.filter((c) => !("whole" in c)) : [];
  return { ...row, snapshots: [...whole, ...cards] as unknown[] };
}

/** The short form as the list reads it: which question, kept by its own sitting, and its skill. */
const listed = (cards: unknown): CatalogDeliverySnapshot[] =>
  (Array.isArray(cards) ? (cards as { q?: string; k?: string; whole?: boolean }[]) : [])
    .filter((c) => c.q && c.whole !== false)
    .map(
      (c) =>
        ({
          binding: { questionId: c.q, catalogSkillId: c.k },
          student: { id: c.q },
          answer: {},
        }) as unknown as CatalogDeliverySnapshot
    );

/** Whether a session's kept copy is a whole one; a question whose copy is not is read from the bank. */
export const frozen = (x: unknown): x is CatalogDeliverySnapshot =>
  !!x && typeof x === "object" && "student" in x && "answer" in x;

/** Later than any sitting. */
const LATER = "9999-12-31";
const newestFirst = (a: Sitting, b: Sitting) => Date.parse(b.startedAt) - Date.parse(a.startedAt);

/** The oldest moment a page holds practice from, or null when nothing came before it: where about
 *  MAX_QUESTIONS questions are in, or where a list that stopped at MOST ends (`ends`), whichever is newer.
 *  `sittings` newest first. */
function reachOf(sittings: readonly Sitting[], ends: readonly (string | null)[]): string | null {
  let sent = 0;
  const full = sittings.findIndex((s) => (sent += s.answers.length) >= MAX_QUESTIONS);
  const stops = [
    ...ends,
    full >= 0 && full < sittings.length - 1 ? sittings[full].startedAt : null,
  ].filter((at): at is string => at !== null);
  return stops.reduce<string | null>(
    (newest, at) => (newest && Date.parse(newest) >= Date.parse(at) ? newest : at),
    null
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

/** A page's sittings as the Mistake Log draws them, newest first. */
function drawSittings(
  all: readonly Sitting[],
  bank: ReadonlyMap<string, CatalogDeliverySnapshot>,
  tagOf: ReadonlyMap<string, string>,
  marks: ReadonlyMap<string, string>,
  dayOf: (at: string) => number,
  zone: string,
  light: boolean
): RealSitting[] {
  const out: RealSitting[] = [];
  for (const s of all) {
    const snaps = new Map(s.snapshots.filter(frozen).map((x) => [x.student.id, x]));
    const asked: RealSitting["asked"] = [];
    for (const a of [...s.answers].sort((x, y) => x.ordinal - y.ordinal)) {
      const snap = snaps.get(a.question_id) ?? bank.get(a.question_id);
      if (!snap) continue;
      const catalogSkill = snap.binding?.catalogSkillId ?? s.catalogSkill ?? a.skill_id ?? "";
      const source = sourceOfAnswer(a);
      const skill =
        tagOf.get(source) ??
        skill72(skillOfSubSkill(creditOf(a.question_id, source, catalogSkill).subSkillId) ?? "")
          ?.name ??
        // a question with no tag at all was counted among the mistakes and shown nowhere
        (a.skill_id && skill72(currentSkillId(a.skill_id))?.name);
      if (!skill) continue;
      const mark = marks.get(a.question_id);
      asked.push({
        id: `${s.id}:${a.ordinal}`,
        questionId: a.question_id,
        kept: snaps.has(a.question_id),
        skill,
        right: a.is_correct,
        seconds: a.response_time_seconds,
        ...(light ? {} : wordsAsked(snap, a.student_answer, s.seed)),
        bookmarked: mark !== undefined,
        flagged: mark === "tutor_flag",
        ...(isExam(s.id) || inExamPool(a) ? { exam: true as const } : {}),
      });
    }
    if (!asked.length) continue;
    // when it was worked on, not when it was made: one is made ready as the page opens, so a Daily 10 done in the
    // evening said "3:12 AM" (found 2027-01-01)
    const first = s.answers.map((a) => a.answered_at).sort()[0] ?? s.startedAt;
    const name = s.mode === "skill" ? s.name || s.setOn || asked[0].skill : s.name || MODES[s.mode];
    out.push({
      id: s.id,
      day: dayOf(first),
      mode: s.mode,
      name,
      at: minutesOf(first, zone),
      began: s.startedAt,
      score: s.score,
      ...(s.seed ? { seed: s.seed } : {}),
      ...(s.setOn ? { setOn: s.setOn } : {}),
      asked,
    });
  }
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
