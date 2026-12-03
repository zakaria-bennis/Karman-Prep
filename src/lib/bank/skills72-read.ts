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
   So the last answer is kept: in this server's memory, and (speed pass, 2026-12-03) in the Worker's
   shared cache, which every server in the same place reads, so a fresh server does not wait either.
   Counts older than ten minutes are still shown at once and read again behind the page. Only when no
   counts were ever kept does a page wait, a second and a half at most: after that it gets none (the
   caller shows its own), while the read finishes behind the page and is kept for the next one. */
const KEEP_MS = 10 * 60_000;
const WAIT_MS = 1500;
/** How long the shared copy lasts at most; it is replaced every ten minutes while pages are read. */
const SHARED_SECONDS = 24 * 60 * 60;
let kept: { at: number; rows: Skill72Reach[] } | null = null;
let reading: Promise<Skill72Reach[] | null> | null = null;

/** The Cloudflare Worker's shared cache (caches.default), or null outside a Worker (tests, scripts,
 *  `next dev`). */
function sharedCache(): Cache | null {
  const store = (globalThis as { caches?: { default?: Cache } }).caches;
  return store?.default ?? null;
}

/** The shared copy's address: a made-up path on the site's own host, which the cache needs. */
function sharedKey(): string {
  const origin = process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com";
  return `${origin.replace(/\/+$/, "")}/__kp-cache/skill72-reachable-counts`;
}

async function readShared(): Promise<{ at: number; rows: Skill72Reach[] } | null> {
  const cache = sharedCache();
  if (!cache) return null;
  try {
    const hit = await cache.match(sharedKey());
    if (!hit) return null;
    const value = (await hit.json()) as { at?: unknown; rows?: unknown };
    return typeof value.at === "number" && Array.isArray(value.rows)
      ? { at: value.at, rows: value.rows as Skill72Reach[] }
      : null;
  } catch {
    return null;
  }
}

async function writeShared(value: { at: number; rows: Skill72Reach[] }): Promise<void> {
  const cache = sharedCache();
  if (!cache) return;
  try {
    await cache.put(
      sharedKey(),
      new Response(JSON.stringify(value), {
        headers: {
          "content-type": "application/json",
          "cache-control": `public, max-age=${SHARED_SECONDS}`,
        },
      })
    );
  } catch {
    // the copy in memory still serves this server
  }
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

/** Reads the view once at a time (a second caller shares the read under way) and keeps the answer. */
function readReachRows(db: SupabaseClient): Promise<Skill72Reach[] | null> {
  if (reading) return reading;
  const read = (async () => {
    try {
      const { data, error } = await db.from("skill72_reachable_counts").select("skill_id, cells");
      if (error || !data) return null;
      kept = { at: Date.now(), rows: spreadReachRows(data as ReachRow[]) };
      await writeShared(kept);
      return kept.rows;
    } catch {
      return null;
    } finally {
      reading = null;
    }
  })();
  reading = read;
  return read;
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
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.rows;
  const shared = await readShared();
  if (shared && (!kept || shared.at > kept.at)) kept = shared;
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.rows;
  const read = readReachRows(db);
  finishBehindPage(read);
  // counts kept from before: shown now, the fresh ones are for the next page
  if (kept) return kept.rows;
  const late = new Promise<null>((done) => setTimeout(() => done(null), WAIT_MS));
  return (await Promise.race([read, late])) ?? kept?.rows ?? null;
}

/** The questions this student can reach behind each of the 72, by skill name (the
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
  reading = null;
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
