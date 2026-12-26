/*
 * Server reads of the bank's Library skill tags (see ./skills72.ts). A failed read returns an empty map,
 * so callers fall back to what they showed before; the Library skill counts return null instead.
 */
import "server-only";
import { after } from "next/server";
import { readShared, writeShared } from "@/lib/cache/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SKILLS72 } from "@/lib/skills/ids72";
import {
  reachableCounts,
  skillNamesByQuestion,
  type ReachRule,
  type Skill72Reach,
  type Skill72Tag,
} from "./skills72";

/* The count below reads the whole question table. When the database has not run it for a minute or so
   it takes five to twelve seconds (measured 2026-11-26), and it was holding up the portal's first page.
   So the last answer is kept: in this server's memory, and (speed pass, 2026-12-03) in the Worker's
   shared cache, which every server in the same place reads, so a fresh server does not wait either.
   Counts older than ten minutes are still shown at once and read again behind the page. Only when no
   counts were ever kept does a page wait, a second and a half at most: after that it gets none (the
   caller shows its own), while the read finishes behind the page and is kept for the next one. */
const KEEP_MS = 10 * 60_000;
/** Counts in which a skill of the list has no question are kept only this long: the list has just grown and
 *  its questions are still being filed (2026-12-25). */
const KEEP_HOLED_MS = 60_000;
const WAIT_MS = 1500;
/** How long the shared copy lasts at most; it is replaced every ten minutes while pages are read. */
const SHARED_SECONDS = 24 * 60 * 60;
/** How long a read behind the page counts as under way, so other pages do not start the same one. */
const READING_MS = 30_000;
let kept: { at: number; rows: Skill72Reach[] } | null = null;
/* When a read behind the page began (0: none). Only the time is shared between pages, never the read
   itself: on Cloudflare Workers a promise started by one request must not be awaited by another. */
let readingSince = 0;

const isFresh = (k: { at: number; rows: Skill72Reach[] }): boolean => {
  const counted = new Set(k.rows.map((r) => r.skill_id));
  return Date.now() - k.at < (SKILLS72.every((s) => counted.has(s.id)) ? KEEP_MS : KEEP_HOLED_MS);
};

const SHARED_NAME = "skill72-reachable-counts";

async function readKept(): Promise<{ at: number; rows: Skill72Reach[] } | null> {
  const value = await readShared<{ at?: unknown; rows?: unknown }>(SHARED_NAME);
  return value && typeof value.at === "number" && Array.isArray(value.rows)
    ? { at: value.at, rows: value.rows as Skill72Reach[] }
    : null;
}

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

/** Reads the view and keeps the answer, here and in the shared cache. */
function readReachRows(db: SupabaseClient): Promise<Skill72Reach[] | null> {
  readingSince = Date.now();
  return (async () => {
    try {
      const { data, error } = await db.from("skill72_reachable_counts").select("skill_id, cells");
      if (error || !data) return null;
      kept = { at: Date.now(), rows: spreadReachRows(data as ReachRow[]) };
      await writeShared(SHARED_NAME, kept, SHARED_SECONDS);
      return kept.rows;
    } catch {
      return null;
    } finally {
      readingSince = 0;
    }
  })();
}

/** Keeps the request open until the read is in, without the page waiting for it. */
function finishBehindPage(read: Promise<unknown>): void {
  try {
    after(() => read.then(() => undefined));
  } catch {
    // not inside a request (a script or a test): the read simply runs on
  }
}

/** Every skill's reachable questions by level and set (the skill72_reachable_counts view), or null
 *  when the counts could not be read in time. Kept counts come back at once; stale ones are read
 *  again behind the page. Filter them with `reachableCounts` once the student's plan is known. */
export async function loadSkill72Reach(db: SupabaseClient): Promise<Skill72Reach[] | null> {
  if (kept && isFresh(kept)) return kept.rows;
  const shared = await readKept();
  if (shared && (!kept || shared.at > kept.at)) kept = shared;
  if (kept && isFresh(kept)) return kept.rows;
  // counts kept from before: shown now, the fresh ones are for the next page (one read at a time)
  if (kept) {
    if (Date.now() - readingSince > READING_MS) finishBehindPage(readReachRows(db));
    return kept.rows;
  }
  const read = readReachRows(db);
  finishBehindPage(read);
  const late = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  return Promise.race([read, late]);
}

/** The questions this student can reach behind each of the skills, by skill name (the
 *  skill72_reachable_counts view, filtered by `rule`). Null when the counts could not be read in
 *  time, so the caller shows its own; a skill missing from a map that was read has none. */
export async function loadSkill72Counts(
  db: SupabaseClient,
  rule: ReachRule
): Promise<Map<string, number> | null> {
  const rows = await loadSkill72Reach(db);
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
  readingSince = 0;
}

/** The skill name of each of these questions that has a tag (read 200 at a time). */
export async function loadSkill72OfQuestions(
  db: SupabaseClient,
  questionIds: readonly string[]
): Promise<Map<string, string>> {
  const ids = [...new Set(questionIds)];
  const pages: string[][] = [];
  for (let i = 0; i < ids.length; i += 200) pages.push(ids.slice(i, i + 200));
  // the pages at once, not one after another (speed pass, 2026-12-03)
  const read = await Promise.all(
    pages.map(async (page) => {
      try {
        const { data, error } = await db
          .from("question_skills72")
          .select("question_id, skill_id")
          .in("question_id", page);
        return !error && data ? (data as Skill72Tag[]) : [];
      } catch {
        return []; // keep what was read
      }
    })
  );
  return skillNamesByQuestion(read.flat());
}
