import "server-only";
import { creditOf } from "@/lib/subskills/map";
import {
  QUESTION_ORIGIN_AND_SKILL,
  skillOfAnswer,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
/*
 * Reads practice for the people around a student (parents, school staff). Callers must check
 * the viewer's right to see each student first. Only skill ids, right or wrong, times and
 * seconds come back: never question ids, question text or the student's answers.
 */
import { clampLevel, type SkillLevel } from "@/components/portal/skill-levels";
import { decayedLevel } from "@/lib/levels/rules";
import { readAllOf } from "@/lib/db/read-all";
import { untypedAdmin, type UntypedAdmin } from "@/lib/school/db";
import { LEVEL_RUN_KINDS } from "@/lib/student/skill-levels-server";
import type { PracticeAnswer } from "./levels";

export interface PracticeActivity {
  answers: PracticeAnswer[];
  /** Seconds spent answering since `since`: skill practice and every quiz-flow run. */
  secondsSince: number;
  /** ISO time of the most recent completed practice, if any. */
  lastPracticedAt: string | null;
  /** Levels the quiz flows saved (`student_skill_levels`), after decay. */
  stored: Map<string, SkillLevel>;
}

type Admin = UntypedAdmin;

/**
 * Levels the quiz flows saved (Daily 10, practice sets, Domain quizzes), by student Clerk id and
 * skill, with decay applied as of `now` (src/lib/levels/rules.ts). Empty when unreadable.
 */
export async function loadSavedLevels(
  studentClerkIds: readonly string[],
  now: Date,
  supabase: Admin = untypedAdmin()
): Promise<Map<string, Map<string, SkillLevel>>> {
  const out = new Map<string, Map<string, SkillLevel>>();
  if (!studentClerkIds.length) return out;
  type Row = {
    student_id: string;
    skill_id: string;
    level: number;
    last_practiced_at: string | null;
  };
  let data: Row[];
  try {
    data = await readAllOf<Row>(studentClerkIds, (some, from, to, count) =>
      supabase
        .from("student_skill_levels")
        .select("student_id, skill_id, level, last_practiced_at", count)
        .in("student_id", some)
        .order("student_id", { ascending: true })
        .order("skill_id", { ascending: true })
        .range(from, to)
    );
  } catch (error) {
    console.error("[progress] saved skill levels could not be read", (error as Error)?.message);
    return out;
  }
  for (const row of data) {
    const bySkill = out.get(row.student_id) ?? new Map<string, SkillLevel>();
    out.set(row.student_id, bySkill);
    bySkill.set(row.skill_id, decayedLevel(clampLevel(row.level), row.last_practiced_at, now));
  }
  return out;
}

/** Practice answers by student Clerk id. Every requested id gets an entry. */
export async function loadPracticeActivity(
  studentClerkIds: readonly string[],
  since: Date,
  supabase: Admin = untypedAdmin()
): Promise<Map<string, PracticeActivity>> {
  // all at once: for a school's 120 students they were 48 reads, one after another
  const [saved, catalog, quizzes] = await Promise.all([
    loadSavedLevels(studentClerkIds, new Date(), supabase),
    readCatalogPractice(studentClerkIds, supabase),
    readQuizRuns(studentClerkIds, supabase),
  ]);
  const out = new Map<string, PracticeActivity>(
    studentClerkIds.map((id) => [
      id,
      { answers: [], secondsSince: 0, lastPracticedAt: null, stored: saved.get(id) ?? new Map() },
    ])
  );
  if (!studentClerkIds.length) return out;
  const sinceIso = since.toISOString();
  const add = (studentId: string, answer: PracticeAnswer, seconds: number | null) => {
    const entry = out.get(studentId);
    if (!entry) return;
    entry.answers.push(answer);
    if (answer.at >= sinceIso) entry.secondsSince += seconds ?? 0;
  };
  const finished = (studentId: string, at: string | null) => {
    const entry = out.get(studentId);
    if (entry && at && (!entry.lastPracticedAt || at > entry.lastPracticedAt))
      entry.lastPracticedAt = at;
  };
  addCatalogPractice(catalog, add, finished);
  addQuizRuns(quizzes, add, finished);
  return out;
}

type AddAnswer = (studentId: string, answer: PracticeAnswer, seconds: number | null) => void;
type Finished = (studentId: string, at: string | null) => void;

type Session = { id: string; student_id: string; skill_id: string; completed_at: string | null };
type SessionAnswer = {
  session_id: string;
  question_id: string | null;
  is_correct: boolean;
  answered_at: string;
  response_time_seconds: number | null;
} & WithQuestionOrigin;

/** Skill practice (`catalog_practice_sessions`) and its answers. */
const readCatalogPractice = (studentClerkIds: readonly string[], supabase: Admin) =>
  Promise.all([
    readAllOf<Session>(studentClerkIds, (some, from, to, count) =>
      supabase
        .from("catalog_practice_sessions")
        .select("id, student_id, skill_id, completed_at", count)
        .in("student_id", some)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    // a variant counts where its real question is filed: its origin comes on this read
    readAllOf<SessionAnswer>(studentClerkIds, (some, from, to, count) =>
      supabase
        .from("catalog_practice_responses")
        .select(
          `session_id, question_id, is_correct, answered_at, response_time_seconds, ${QUESTION_ORIGIN_AND_SKILL}`,
          count
        )
        .in("student_id", some)
        // by student first: by id alone, the database reads the whole table in order until a page is full
        .order("student_id", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);

function addCatalogPractice(
  [sessions, responses]: [Session[], SessionAnswer[]],
  add: AddAnswer,
  finished: Finished
) {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  for (const s of sessions) finished(s.student_id, s.completed_at);
  for (const r of responses) {
    const session = byId.get(r.session_id);
    if (!session) continue;
    const credit = creditOf(r.question_id ?? "", sourceOfAnswer(r), session.skill_id);
    add(
      session.student_id,
      {
        ...credit,
        skill72: skillOfAnswer(r, credit.subSkillId),
        correct: r.is_correct,
        at: r.answered_at,
      },
      r.response_time_seconds
    );
  }
}

type Run = { id: string; student_id: string; kind: string; completed_at: string | null };
type RunAnswer = {
  run_id: string;
  question_id: string;
  skill_id: string;
  is_correct: boolean;
  used_hint: boolean | null;
  answered_at: string;
  response_time_seconds: number | null;
} & WithQuestionOrigin;

/** The quiz flows (`quiz_runs`: Daily 10, sets, Domain quizzes, full tests, the diagnostic) and their answers. */
const readQuizRuns = (studentClerkIds: readonly string[], supabase: Admin) =>
  Promise.all([
    readAllOf<Run>(studentClerkIds, (some, from, to, count) =>
      supabase
        .from("quiz_runs")
        .select("id, student_id, kind, completed_at", count)
        .in("student_id", some)
        .order("id", { ascending: true })
        .range(from, to)
    ),
    // a variant counts where its real question is filed: its origin comes on this read
    readAllOf<RunAnswer>(studentClerkIds, (some, from, to, count) =>
      supabase
        .from("quiz_run_responses")
        .select(
          `run_id, question_id, skill_id, is_correct, used_hint, answered_at, response_time_seconds, ${QUESTION_ORIGIN_AND_SKILL}`,
          count
        )
        .in("student_id", some)
        // a question the clock ran out on is kept as a blank row: not an answer
        .neq("student_answer", "")
        .order("student_id", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
    ),
  ]);

function addQuizRuns([runs, responses]: [Run[], RunAnswer[]], add: AddAnswer, finished: Finished) {
  const byId = new Map(runs.map((r) => [r.id, r]));
  const levelKinds = new Set<string>(LEVEL_RUN_KINDS);
  for (const r of runs) finished(r.student_id, r.completed_at);
  for (const r of responses) {
    const run = byId.get(r.run_id);
    if (!run) continue;
    const credit = creditOf(r.question_id, sourceOfAnswer(r), r.skill_id);
    add(
      run.student_id,
      {
        ...credit,
        skill72: skillOfAnswer(r, credit.subSkillId),
        correct: r.is_correct,
        at: r.answered_at,
        // the levels read only the flows the student's portal reads, with the hint (data audit)
        levels: levelKinds.has(run.kind),
        hint: !!r.used_hint,
      },
      r.response_time_seconds
    );
  }
}

/** The level check's estimates (not an exam, and not the predicted score) for each student users.id, oldest first. */
export async function loadScoreHistory(
  studentUserIds: readonly string[],
  supabase: Admin = untypedAdmin()
): Promise<Map<string, { takenAt: string; low: number; high: number }[]>> {
  const out = new Map<string, { takenAt: string; low: number; high: number }[]>(
    studentUserIds.map((id) => [id, []])
  );
  if (!studentUserIds.length) return out;
  const { data, error } = await supabase
    .from("diagnostic_results")
    .select("user_id, taken_at, score_range_low, score_range_high")
    .in("user_id", [...studentUserIds])
    .order("taken_at", { ascending: true });
  if (error) throw error;
  for (const row of (data ?? []) as {
    user_id: string;
    taken_at: string;
    score_range_low: number;
    score_range_high: number;
  }[]) {
    out.get(row.user_id)?.push({
      takenAt: row.taken_at,
      low: row.score_range_low,
      high: row.score_range_high,
    });
  }
  return out;
}
