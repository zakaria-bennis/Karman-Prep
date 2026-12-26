/*
 * A student's skill levels, from two places:
 *   - `student_skill_levels`: the levels the quiz flows save as the Daily 10, practice sets and
 *     Domain quizzes are answered (claude/overnight-quiz-7856ae, rules in src/lib/levels/).
 *     Read when the table exists; decay is applied as of now.
 *   - catalog practice answers saved before those flows (catalog_practice_sessions +
 *     catalog_practice_responses), turned into levels with `levels.ts` (the same rule).
 * Each skill shows the higher of the two. The older lesson map (learn_node_status) is keyed by
 * legacy node ids, not catalog skills, so it is not mapped.
 *
 * Levels are per SUB-SKILL (founder, 2026-11-08): every answer carries its question id, and the
 * stored map (src/lib/subskills/map.ts) says which sub-skill that question belongs to. A catalog
 * skill with one sub-skill keeps its own id, so older saved levels for it still count.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll, readAllCounted } from "@/lib/db/read-all";
import { clampLevel } from "@/components/portal/skill-levels";
import { creditOf } from "@/lib/subskills/map";
import {
  QUESTION_ORIGIN,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { decay, levelFromAnswers, type LevelAnswer, type SkillLevel } from "./levels";
import { loadStoredLevels as loadSavedStates } from "@/lib/levels/server";
import type { LevelState } from "@/lib/levels/rules";

export interface SkillAnswer extends LevelAnswer {
  skillId: string;
  /** Where the answer's level lives: its question's sub-skill. */
  subSkillId: string;
  seconds: number;
  sessionId: string;
  /** A quiz run's answer also says which question it was and its place in the run. */
  questionId?: string;
  ordinal?: number;
}

type SessionRow = { id: string; skill_id: string };
type ResponseRow = {
  session_id: string;
  question_id: string;
  is_correct: boolean;
  answered_at: string;
  response_time_seconds: number;
} & WithQuestionOrigin;

/** Every saved catalog practice answer for a student (Clerk id), oldest first. */
export async function loadSkillAnswers(clerkId: string): Promise<SkillAnswer[]> {
  // The generated types predate the catalog practice tables, so read them untyped.
  const db = createAdminClient() as unknown as SupabaseClient;
  // every row, a page at a time: a read stops at 1,000 rows however many are asked for (read-all.ts).
  // A failed read throws (data audit, 2026-12-04): an empty list would read as "never practiced".
  const sessions = await readAll<SessionRow>((from, to) =>
    db
      .from("catalog_practice_sessions")
      .select("id, skill_id")
      .eq("student_id", clerkId)
      .order("id", { ascending: true })
      .range(from, to)
  );
  if (!sessions.length) return [];
  const bySession = new Map(sessions.map((s) => [s.id, s.skill_id]));
  const ids = [...bySession.keys()];
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 200) parts.push(ids.slice(i, i + 200));
  // the chunks side by side, not one after another
  const rows = (
    await Promise.all(
      parts.map((part) =>
        readAll<ResponseRow>((from, to) =>
          db
            .from("catalog_practice_responses")
            // a variant counts where its real question is filed: its origin comes on this read
            .select(
              `session_id, question_id, is_correct, answered_at, response_time_seconds, ${QUESTION_ORIGIN}`
            )
            .in("session_id", part)
            .order("session_id", { ascending: true })
            .order("question_id", { ascending: true })
            .range(from, to)
        )
      )
    )
  ).flat();
  return rows
    .map((r) => ({
      ...creditOf(r.question_id ?? "", sourceOfAnswer(r), bySession.get(r.session_id) ?? ""),
      sessionId: r.session_id,
      correct: r.is_correct,
      at: r.answered_at,
      seconds: r.response_time_seconds,
    }))
    .filter((a) => a.skillId)
    .sort((a, b) => Date.parse(a.at as string) - Date.parse(b.at as string));
}

/** The quiz flows whose answers move skill levels; a full test, the diagnostic, a time trial and the
 *  rest do not (the student's portal and the school roster read the same list). */
export const LEVEL_RUN_KINDS = ["daily-ten", "practice-set", "domain-quiz"] as const;

type RunAnswerRow = {
  run_id: string;
  question_id: string;
  skill_id: string;
  is_correct: boolean;
  used_hint: boolean;
  answered_at: string;
  response_time_seconds: number;
  ordinal: number;
} & WithQuestionOrigin;

/**
 * Answers from the quiz flows' practice sets, Daily 10s and Domain quizzes (`quiz_run_responses`),
 * oldest first, each run as one session. For the mistake log, time spent and personal bests.
 * Levels read these too: runs saved before sub-skills stored their level against the whole
 * skill, so the answers are what place them in sub-skills.
 */
export async function loadRunAnswers(clerkId: string): Promise<SkillAnswer[]> {
  const db = createAdminClient() as unknown as SupabaseClient;
  // every answer: one read stops at 1,000 rows, and ordered oldest first that kept a busy student's
  // OLDEST thousand and dropped every newer answer (data audit, 2026-12-04). Counted first, then the
  // pages side by side; a failed read throws, never an empty list that reads as "never practiced".
  const kinds = [...LEVEL_RUN_KINDS];
  const data = await readAllCounted<RunAnswerRow>(
    () =>
      db
        .from("quiz_run_responses")
        .select("id, quiz_runs!inner(kind)", { count: "exact", head: true })
        .eq("student_id", clerkId)
        .in("quiz_runs.kind", kinds),
    (from, to) =>
      db
        .from("quiz_run_responses")
        .select(
          `run_id, question_id, skill_id, is_correct, used_hint, answered_at, response_time_seconds, ordinal, quiz_runs!inner(kind), ${QUESTION_ORIGIN}`
        )
        .eq("student_id", clerkId)
        .in("quiz_runs.kind", kinds)
        .order("answered_at", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
  );
  return data.map((r) => ({
    ...creditOf(r.question_id ?? "", sourceOfAnswer(r), r.skill_id),
    sessionId: r.run_id,
    correct: r.is_correct,
    hint: r.used_hint,
    at: r.answered_at,
    seconds: r.response_time_seconds,
    questionId: r.question_id,
    ordinal: r.ordinal,
  }));
}

/** Levels by sub-skill id. Sub-skills with no answers are absent (read them as 0). */
export function levelsBySubSkill(
  answers: readonly Pick<SkillAnswer, "subSkillId" | "correct" | "at" | "hint">[],
  nowMs = Date.now()
): Map<string, SkillLevel> {
  const grouped = new Map<string, LevelAnswer[]>();
  for (const a of answers) {
    const list = grouped.get(a.subSkillId) ?? [];
    list.push(a);
    grouped.set(a.subSkillId, list);
  }
  const out = new Map<string, SkillLevel>();
  for (const [id, list] of grouped) {
    const time = (at: string | number) => (typeof at === "number" ? at : Date.parse(at));
    const sorted = [...list].sort((x, y) => time(x.at) - time(y.at));
    out.set(id, levelFromAnswers(sorted, nowMs));
  }
  return out;
}

/** Levels the quiz flows saved, with decay applied. Empty when the table isn't there yet. */
export async function loadStoredLevels(
  clerkId: string,
  nowMs = Date.now()
): Promise<Map<string, SkillLevel>> {
  const out = new Map<string, SkillLevel>();
  try {
    const db = createAdminClient() as unknown as SupabaseClient;
    const { data, error } = await db
      .from("student_skill_levels")
      .select("skill_id, level, last_practiced_at")
      .eq("student_id", clerkId)
      .limit(500);
    if (error || !data) return out;
    for (const r of data as {
      skill_id: string;
      level: number;
      last_practiced_at: string | null;
    }[]) {
      const last = r.last_practiced_at ? Date.parse(r.last_practiced_at) : null;
      out.set(r.skill_id, decay(clampLevel(r.level), Number.isFinite(last) ? last : null, nowMs));
    }
  } catch {
    /* No table yet: only catalog practice counts. */
  }
  return out;
}

/** The higher level of each skill from the two sources. */
export function withStored(
  computed: ReadonlyMap<string, SkillLevel>,
  stored: ReadonlyMap<string, SkillLevel>
): Map<string, SkillLevel> {
  const out = new Map(computed);
  for (const [skill, level] of stored)
    out.set(skill, Math.max(out.get(skill) ?? 0, level) as SkillLevel);
  return out;
}

/** The student's two answer reads and their saved levels (student_skill_levels, as saved, before
 *  decay), started once for everything one request needs them for: the Daily 10's start read every
 *  answer twice, and the saved levels twice (data audit reviews, 2026-12-04). A failed answer read
 *  surfaces only where it is awaited; saved levels that cannot be read are none, logged. */
export type AnswerReads = {
  practice: Promise<SkillAnswer[]>;
  runs: Promise<SkillAnswer[]>;
  saved: Promise<Map<string, LevelState>>;
};

export function startAnswerReads(clerkId: string): AnswerReads {
  const practice = loadSkillAnswers(clerkId);
  const runs = loadRunAnswers(clerkId);
  practice.catch(() => undefined);
  runs.catch(() => undefined);
  const saved = loadSavedStates(clerkId).catch((e: unknown) => {
    console.error("[levels] saved skill levels could not be read:", (e as Error)?.message);
    return new Map<string, LevelState>();
  });
  return { practice, runs, saved };
}

/** One answer read for the levels: a failure is logged and reads as no answers, so the other read's
 *  levels still count (data audit review, 2026-12-04). */
const orEmpty = (read: Promise<SkillAnswer[]>, label: string) =>
  read.catch((e: unknown) => {
    console.error(`[levels] ${label} could not be read:`, (e as Error)?.message);
    return [] as SkillAnswer[];
  });

/** Every sub-skill's level: practice and run answers, and the levels the quiz flows saved.
 *  `exceptRun`: leave one run's answers out, for the level a skill stood at before that run.
 *  `reads`: answer reads already started for this student (startAnswerReads). */
export async function loadSkillLevels(
  clerkId: string,
  exceptRun?: string,
  reads: AnswerReads = startAnswerReads(clerkId)
): Promise<Map<string, SkillLevel>> {
  const [answers, runs, saved] = await Promise.all([
    orEmpty(reads.practice, "practice answers"),
    orEmpty(reads.runs, "run answers"),
    reads.saved,
  ]);
  const nowMs = Date.now();
  const stored = new Map<string, SkillLevel>();
  for (const [id, s] of saved) {
    const last = s.lastPracticedAt ? Date.parse(s.lastPracticedAt) : null;
    stored.set(id, decay(s.level, Number.isFinite(last) ? last : null, nowMs));
  }
  const earlier = exceptRun ? runs.filter((r) => r.sessionId !== exceptRun) : runs;
  return withStored(levelsBySubSkill([...answers, ...earlier], nowMs), stored);
}
