import "server-only";
/*
 * The question bank, read only (never a write to quiz_questions or its tags). Counts of real practice
 * questions per skill and level against the target (210 a skill, 30 a level; prototypes/SKILL-COUNTS-
 * 2026-11-29.md), generated questions per skill, the founder's review progress on them, and the
 * questions students reported.
 */
import { SKILLS72, currentSkillId, endedInto, skill72, type Section72 } from "@/lib/skills/ids72";
import { readAll, readAllCounted } from "@/lib/db/read-all";
import { adb, rows } from "./db";

export const TARGET_SKILL = 210;
export const TARGET_LEVEL = 30;
export const LEVELS = [1, 2, 3, 4, 5, 6, 7] as const;

export interface SkillCount {
  id: string;
  name: string;
  section: Section72;
  domain: string;
  /** Real questions students practice from, by level 1 to 7 (index 0 is level 1). */
  levels: number[];
  practice: number;
  /** Real questions held back for the full-length exams. */
  exams: number;
  generated: number;
  reviewed: number;
  approved: number;
}

type Tagged = {
  skill_id: string;
  quiz_questions: { difficulty_level: number | null; pool: string } | null;
};

const FRESH_MS = 5 * 60_000;
let cache: { at: number; tagged: Tagged[] } | null = null;

/** Every live real question's skill, level and pool, paged (about 11,000 rows), kept five minutes. */
async function loadTagged(): Promise<Tagged[]> {
  if (cache && Date.now() - cache.at < FRESH_MS) return cache.tagged;
  const db = adb();
  const out: Tagged[] = [];
  for (let from = 0; from < 60_000; from += 1000) {
    const page = await rows<Tagged>(
      db
        .from("question_skills72")
        .select("skill_id, quiz_questions!inner(difficulty_level, pool)")
        .eq("quiz_questions.is_live", true)
        .eq("quiz_questions.origin", "original")
        .order("question_id")
        .range(from, from + 999)
    );
    out.push(...page);
    if (page.length < 1000) break;
  }
  cache = { at: Date.now(), tagged: out };
  return out;
}

type OriginCount = { skill_id: string; origin: string; questions: number };
let originCache: { at: number; counts: OriginCount[] } | null = null;

/** Generated and original questions per skill, kept for five minutes. The view answers in about a
 *  tenth of a second (20261206100000_pool_rows_tag_order.sql); it is tried three times. A read that
 *  still fails throws: these counts must never show as "no generated questions" when they were not
 *  read. (The skill-by-skill count it fell back to, 144 queries, is gone: it held admin loads for 15
 *  to 70 seconds while the database was busy.) */
async function originCounts(): Promise<OriginCount[]> {
  if (originCache && Date.now() - originCache.at < 5 * 60_000) return originCache.counts;
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await adb()
      .from("skill72_origin_counts")
      .select("skill_id, origin, questions");
    if (!error && Array.isArray(data)) {
      originCache = { at: Date.now(), counts: data as OriginCount[] };
      return originCache.counts;
    }
  }
  throw new Error("The question counts did not load");
}

/** Every skill's counts. Throws when the generated counts could not be read (never zeros). */
export async function loadSkillCounts(): Promise<SkillCount[]> {
  // the per-skill counts are read first and alone: read beside the forty pages of tagged questions
  // below, they ran past the database's time limit every time (admin walk, 2026-12-01)
  return countsWith(await originCounts());
}

/** The Bank page's counts: when the generated counts could not be read the page still shows,
 *  with `generatedRead` false so it marks them unavailable instead of showing zeros. */
export async function loadBankCounts(): Promise<{ counts: SkillCount[]; generatedRead: boolean }> {
  const origin = await originCounts().catch(() => null);
  return { counts: await countsWith(origin ?? []), generatedRead: origin !== null };
}

async function countsWith(origin: OriginCount[]): Promise<SkillCount[]> {
  const db = adb();
  const [tagged, reviews] = await Promise.all([
    loadTagged(),
    // every decision, past Supabase's 1,000-row cap (a capped read undercounted, review finding B4)
    readAll<{ skill_id: string | null; verdict: string }>((f, t) =>
      db
        .from("generated_question_reviews")
        .select("question_id, skill_id, verdict")
        .order("question_id")
        .range(f, t)
    ).catch(() => []),
  ]);
  const by = new Map<string, SkillCount>(
    SKILLS72.map((s) => [
      s.id,
      {
        id: s.id,
        name: s.name,
        section: s.section,
        domain: s.domain,
        levels: [0, 0, 0, 0, 0, 0, 0],
        practice: 0,
        exams: 0,
        generated: 0,
        reviewed: 0,
        approved: 0,
      },
    ])
  );
  for (const t of tagged) {
    const s = by.get(currentSkillId(t.skill_id));
    const q = t.quiz_questions;
    if (!s || !q) continue;
    if (q.pool === "practice") {
      s.practice += 1;
      const l = q.difficulty_level;
      if (l && l >= 1 && l <= 7) s.levels[l - 1] += 1;
    } else s.exams += 1;
  }
  for (const o of origin) {
    const s = by.get(currentSkillId(o.skill_id));
    if (s && o.origin === "generated") s.generated += o.questions;
  }
  for (const r of reviews) {
    const s = r.skill_id ? by.get(currentSkillId(r.skill_id)) : undefined;
    if (!s) continue;
    s.reviewed += 1;
    if (r.verdict === "approved") s.approved += 1;
  }
  return [...by.values()];
}

/** How far a skill is from the target: the questions it still needs, level by level. */
export function shortfall(s: Pick<SkillCount, "levels">): number {
  return s.levels.reduce((t, n) => t + Math.max(0, TARGET_LEVEL - n), 0);
}

export interface Reported {
  id: string;
  questionId: string;
  note: string;
  at: string;
  who: string | null;
  kind: "student" | "generated";
}

/** Every question students reported (not yet resolved), and generated questions reported in the portal.
 *  Null when the students' reports could not be read: never shown as none. */
export async function loadReports(): Promise<Reported[] | null> {
  const db = adb();
  type Flag = {
    id: string;
    question_id: string;
    flag_note: string | null;
    created_at: string;
    student_id: string | null;
  };
  const [flags, gen] = await Promise.all([
    readAllCounted<Flag>((from, to, count) =>
      db
        .from("flagged_questions")
        .select("id, question_id, flag_note, created_at, student_id", count)
        .eq("resolved", false)
        .order("id")
        .range(from, to)
    ).catch(() => null),
    readAllCounted<{ question_id: string; reason: string; created_at: string }>((from, to, count) =>
      db
        .from("generated_question_reports")
        .select("question_id, reason, created_at", count)
        .order("id")
        .range(from, to)
    ).catch(() => []),
  ]);
  if (!flags) return null;
  return [
    ...flags.map((f) => ({
      id: f.id,
      questionId: f.question_id,
      note: f.flag_note?.trim() || "Something is wrong with this one",
      at: f.created_at,
      who: f.student_id,
      kind: "student" as const,
    })),
    ...gen.map((g) => ({
      id: `${g.question_id}:${g.created_at}`,
      questionId: g.question_id,
      note: g.reason,
      at: g.created_at,
      who: null,
      kind: "generated" as const,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** How many of the reports dealt with are listed: the newest. */
export const DEALT = 20;
export interface Dealt {
  id: string;
  questionId: string;
  note: string;
  at: string;
}

/** The students' reports that were dealt with last, by the founder or by a tutor. Null when unread. */
export async function loadDealtWith(): Promise<Dealt[] | null> {
  const { data, error } = await adb()
    .from("flagged_questions")
    .select("id, question_id, flag_note, resolved_at")
    .eq("resolved", true)
    .not("resolved_at", "is", null)
    .order("resolved_at", { ascending: false })
    .limit(DEALT);
  if (error) return null;
  type Row = { id: string; question_id: string; flag_note: string | null; resolved_at: string };
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    questionId: r.question_id,
    note: r.flag_note?.trim() || "Something is wrong with this one",
    at: r.resolved_at,
  }));
}

export const BATCH = 20;

/** The tags a skill's questions carry: its own, and those of the skills that ended in it. */
const tagsFor = (skillId: string) => {
  const id = currentSkillId(skillId);
  return [id, ...endedInto(id)];
};

/** As many question ids as one read's address holds. */
const IDS_A_READ = 100;

/** Which of these questions have a decision, whatever skill they were filed under when it was made. Throws when that
 *  cannot be read. */
async function decidedAmong(questionIds: readonly string[]): Promise<Set<string>> {
  const parts: string[][] = [];
  for (let i = 0; i < questionIds.length; i += IDS_A_READ)
    parts.push(questionIds.slice(i, i + IDS_A_READ));
  const got = await Promise.all(
    parts.map((ids) =>
      readAll<{ question_id: string }>((f, t) =>
        adb()
          .from("generated_question_reviews")
          .select("question_id")
          .in("question_id", ids)
          .order("question_id")
          .range(f, t)
      )
    )
  );
  return new Set(got.flat().map((r) => r.question_id));
}

/** The next generated questions in a skill (and level) that the founder has not reviewed yet. */
export async function nextToReview(skillId: string, level: number | null): Promise<string[]> {
  if (!skill72(skillId)) return [];
  const db = adb();
  const out: string[] = [];
  for (let from = 0; from < 40_000 && out.length < BATCH; from += 500) {
    let q = db
      .from("question_skills72")
      .select("question_id, quiz_questions!inner(id, created_at, difficulty_level)")
      .in("skill_id", tagsFor(skillId))
      .eq("quiz_questions.origin", "generated")
      .eq("quiz_questions.is_live", true)
      .order("question_id")
      .range(from, from + 499);
    if (level) q = q.eq("quiz_questions.difficulty_level", level);
    const page = await rows<{ question_id: string }>(q);
    // decided by question, not by the skill kept with the decision: a question that has moved to another skill is not
    // asked about again. If the decisions cannot be read, offer nothing rather than bring one back (finding B4)
    const done = await decidedAmong(page.map((r) => r.question_id)).catch(() => null);
    if (!done) return [];
    for (const r of page)
      if (!done.has(r.question_id) && out.length < BATCH) out.push(r.question_id);
    if (page.length < 500) break;
  }
  return out;
}

/** Generated questions in a skill by level, for the reader's level choice. */
export async function generatedByLevel(skillId: string): Promise<number[]> {
  const db = adb();
  return Promise.all(
    LEVELS.map((l) =>
      db
        .from("question_skills72")
        .select("question_id, quiz_questions!inner(id)", { count: "exact", head: true })
        .in("skill_id", tagsFor(skillId))
        .eq("quiz_questions.origin", "generated")
        .eq("quiz_questions.is_live", true)
        .eq("quiz_questions.difficulty_level", l)
        .then(
          (r) => r.count ?? 0,
          () => 0
        )
    )
  );
}

export async function reviewTotals(): Promise<
  Record<"approved" | "rejected" | "needs_fixing", number>
> {
  const db = adb();
  const one = (v: string) =>
    db
      .from("generated_question_reviews")
      .select("*", { count: "exact", head: true })
      .eq("verdict", v)
      .then(
        (r) => r.count ?? 0,
        () => 0
      );
  const [approved, rejected, needs_fixing] = await Promise.all([
    one("approved"),
    one("rejected"),
    one("needs_fixing"),
  ]);
  return { approved, rejected, needs_fixing };
}
