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
  QUESTION_ORIGIN_AND_SKILL,
  skillOfAnswer,
  sourceOfAnswer,
  type WithQuestionOrigin,
} from "@/lib/assembler/variant-source";
import { decay, levelFromAnswers, type LevelAnswer, type SkillLevel } from "./levels";
import { loadStoredLevels as loadSavedStates } from "@/lib/levels/server";
import type { LevelState } from "@/lib/levels/rules";
import { ownLevels, type OwnLevels } from "@/lib/skills/own-levels";

export interface SkillAnswer extends LevelAnswer {
  skillId: string;
  /** Where the answer's level lives: its question's sub-skill. */
  subSkillId: string;
  /** Its question's own skill, as tagged; null when none is on file (skills/own-levels.ts). */
  skill72?: string | null;
  seconds: number;
  sessionId: string;
  /** A quiz run's answer also says which question it was and its place in the run. */
  questionId?: string;
  ordinal?: number;
}

type ResponseRow = {
  question_id: string;
  is_correct: boolean;
  answered_at: string;
  response_time_seconds: number;
} & WithQuestionOrigin;
/** A catalog practice session with its answers. */
export type PracticeRow = {
  id: string;
  skill_id: string;
  completed_at: string | null;
  catalog_practice_responses: ResponseRow[] | null;
};

/** Every catalog practice session of a student (Clerk id) with its answers, by id. */
export async function loadPracticeRows(clerkId: string): Promise<PracticeRow[]> {
  // The generated types predate the catalog practice tables, so read them untyped.
  const db = createAdminClient() as unknown as SupabaseClient;
  // every row, a page at a time: a read stops at 1,000 rows however many are asked for (read-all.ts).
  // A failed read throws (data audit, 2026-12-04): an empty list would read as "never practiced".
  return readAll<PracticeRow>((from, to) =>
    db
      .from("catalog_practice_sessions")
      // a variant counts where its real question is filed: its origin comes on this read
      .select(
        `id, skill_id, completed_at, catalog_practice_responses(question_id, is_correct, answered_at, response_time_seconds, ${QUESTION_ORIGIN_AND_SKILL})`
      )
      .eq("student_id", clerkId)
      .order("id", { ascending: true })
      .range(from, to)
  );
}

/** The answers of those sessions, oldest first. Pure. */
export const practiceAnswersOf = (rows: readonly PracticeRow[]): SkillAnswer[] =>
  rows
    .flatMap((s) =>
      [...(s.catalog_practice_responses ?? [])]
        .sort((a, b) => (a.question_id < b.question_id ? -1 : 1))
        .map((r) => {
          const credit = creditOf(r.question_id ?? "", sourceOfAnswer(r), s.skill_id ?? "");
          return {
            ...credit,
            skill72: skillOfAnswer(r, credit.subSkillId),
            sessionId: s.id,
            correct: r.is_correct,
            at: r.answered_at,
            seconds: r.response_time_seconds,
          };
        })
    )
    .filter((a) => a.skillId)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

/** Every saved catalog practice answer for a student (Clerk id), oldest first. */
export const loadSkillAnswers = async (clerkId: string): Promise<SkillAnswer[]> =>
  practiceAnswersOf(await loadPracticeRows(clerkId));

/** The quiz flows whose answers move skill levels; a full test, the diagnostic, a time trial and the
 *  rest do not (the student's portal and the school roster read the same list). */
export const LEVEL_RUN_KINDS = ["daily-ten", "practice-set", "domain-quiz"] as const;

/** What a level needs of a quiz answer. */
export type RunAnswerRow = {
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
  // OLDEST thousand and dropped every newer answer (data audit, 2026-12-04). The first page says how
  // many there are, the others follow side by side; a failed read throws, never an empty list that
  // reads as "never practiced".
  const data = await readAllCounted<RunAnswerRow>((from, to, count) =>
    db
      .from("quiz_run_responses")
      .select(
        `run_id, question_id, skill_id, is_correct, used_hint, answered_at, response_time_seconds, ordinal, quiz_runs!inner(kind), ${QUESTION_ORIGIN_AND_SKILL}`,
        count
      )
      .eq("student_id", clerkId)
      .in("quiz_runs.kind", [...LEVEL_RUN_KINDS])
      .order("answered_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to)
  );
  return runAnswersOf(data);
}

/** Those rows as answers, each run as one session. Pure. */
export const runAnswersOf = (rows: readonly RunAnswerRow[]): SkillAnswer[] =>
  rows.map((r) => {
    const credit = creditOf(r.question_id ?? "", sourceOfAnswer(r), r.skill_id);
    return {
      ...credit,
      skill72: skillOfAnswer(r, credit.subSkillId),
      sessionId: r.run_id,
      correct: r.is_correct,
      hint: r.used_hint,
      at: r.answered_at,
      seconds: r.response_time_seconds,
      questionId: r.question_id,
      ordinal: r.ordinal,
    };
  });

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

/** The answers that levels are worked out from, and the levels the quiz flows saved, decayed to now. */
async function levelSources(reads: AnswerReads, exceptRun?: string) {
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
  return { every: [...answers, ...earlier], stored, nowMs };
}

/** Every sub-skill's level: practice and run answers, and the levels the quiz flows saved. */
export async function loadSkillLevels(clerkId: string): Promise<Map<string, SkillLevel>> {
  const { every, stored, nowMs } = await levelSources(startAnswerReads(clerkId));
  return withStored(levelsBySubSkill(every, nowMs), stored);
}

/** Each Library skill's sub-skill levels from its own answers (src/lib/skills/own-levels.ts).
 *  `exceptRun`: leave one run's answers out, for the level a skill stood at before that run.
 *  `reads`: answer reads already started for this student (startAnswerReads). */
export async function loadOwnLevels(
  clerkId: string,
  exceptRun?: string,
  reads: AnswerReads = startAnswerReads(clerkId)
): Promise<OwnLevels> {
  const { every, stored, nowMs } = await levelSources(reads, exceptRun);
  return ownLevels(every, stored, nowMs);
}
