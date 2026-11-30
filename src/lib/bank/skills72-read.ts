/*
 * Server reads of the bank's 72-skill tags (see ./skills72.ts). A failed read returns an empty map,
 * so callers fall back to what they showed before; the 72-skill counts return null instead.
 */
import "server-only";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  reachableCounts,
  skillNamesByQuestion,
  type ReachRule,
  type Skill72Reach,
  type Skill72Tag,
} from "./skills72";

/* The count below reads the whole question table. When the database has not run it for a minute or so
   it takes five to twelve seconds (measured 2026-11-26), and it was holding up the portal's first page.
   So the last answer is kept for ten minutes, and a page waits a second and a half at most: after that
   it gets the last known counts (or none, and the caller shows its own), while the read finishes
   behind the page and is kept for the next one. */
const KEEP_MS = 10 * 60_000;
const WAIT_MS = 1500;
let kept: { at: number; rows: Skill72Reach[] } | null = null;

/** One row of the view: one skill, with its split (see the migration
 *  20261129210000_skill72_reachable_counts.sql). One row per skill keeps the read under the API's
 *  1,000-row cap. */
type ReachRow = {
  skill_id: string;
  cells: Omit<Skill72Reach, "skill_id">[] | null;
};

/** The view's rows, one per skill, spread back into one row per skill, level and set. */
export function spreadReachRows(rows: readonly ReachRow[]): Skill72Reach[] {
  return rows.flatMap((r) => (r.cells ?? []).map((c) => ({ ...c, skill_id: r.skill_id })));
}

async function readReachRows(db: SupabaseClient): Promise<Skill72Reach[] | null> {
  try {
    const { data, error } = await db.from("skill72_reachable_counts").select("skill_id, cells");
    if (error || !data) return null;
    kept = { at: Date.now(), rows: spreadReachRows(data as ReachRow[]) };
    return kept.rows;
  } catch {
    return null;
  }
}

/** The questions this student can reach behind each of the 72, by skill name (the
 *  skill72_reachable_counts view, filtered by `rule`). Null when the counts could not be read in
 *  time, so the caller shows its own; a skill missing from a map that was read has none. */
export async function loadSkill72Counts(
  db: SupabaseClient,
  rule: ReachRule
): Promise<Map<string, number> | null> {
  if (kept && Date.now() - kept.at < KEEP_MS) return reachableCounts(kept.rows, rule);
  const reading = readReachRows(db);
  try {
    // keeps the request open until the read is in, without the page waiting for it
    after(() => reading.then(() => undefined));
  } catch {
    // not inside a request (a script or a test): the read simply runs on
  }
  const late = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  const rows = (await Promise.race([reading, late])) ?? kept?.rows;
  return rows ? reachableCounts(rows, rule) : null;
}

/** The Library's count for one skill: what this student can reach (0 when the counts were read and
 *  the skill has none), or `fallback` only when the counts could not be read. */
export function libraryQuestionCount(
  counts: ReadonlyMap<string, number> | null,
  name: string,
  fallback: () => number
): number {
  return counts ? (counts.get(name) ?? 0) : fallback();
}

/** Forget the kept counts (tests only). */
export function forgetKeptCounts(): void {
  kept = null;
}

/** The skill name of each of these questions that has a tag (read 200 at a time). */
export async function loadSkill72OfQuestions(
  db: SupabaseClient,
  questionIds: readonly string[]
): Promise<Map<string, string>> {
  const rows: Skill72Tag[] = [];
  const ids = [...new Set(questionIds)];
  for (let i = 0; i < ids.length; i += 200) {
    try {
      const { data, error } = await db
        .from("question_skills72")
        .select("question_id, skill_id")
        .in("question_id", ids.slice(i, i + 200));
      if (!error && data) rows.push(...(data as Skill72Tag[]));
    } catch {
      // keep what was read
    }
  }
  return skillNamesByQuestion(rows);
}
