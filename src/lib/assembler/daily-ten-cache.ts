/*
 * Server only. The Daily 10's bank from the candidate cache (migration 20261207200000_daily_candidates,
 * design db-speed/DAILY10-CACHE.md): one primary-key read of a few question ids per skill and level,
 * then one read of only the chosen questions through catalog_pool_rows' p_only_ids path, which runs the
 * full gate again on each. The cache says where to look; the gate decides what is served.
 *
 * Returns null, after one log line naming the reason, whenever the cached bank cannot be trusted to
 * make a full ten; the caller then uses today's read (loadDailyBank). The reasons:
 *   empty    no fill yet
 *   stale    the fill is over CACHE_MAX_AGE_MS old
 *   switch   the fill was made under the other value of show_graded_generated
 *   spent    a skill's every cached candidate is one the student answered
 *   short    a section has fewer than DAILY_TEN_PER_SECTION skills after the gate
 *   threw    a read failed
 * (A short ten after picking is the caller's fall-over: daily-ten-run.ts.)
 */
import { DAILY_TEN_PER_SECTION } from "@/lib/daily-ten/select";
import { createAdminClient } from "@/lib/supabase/server";
import { loadAdmittedBank, type AdmittedBank } from "./bank";
import { skillsIn } from "./daily-ten-bank";
import type { Answered } from "./variant-family";

/** A fill older than this is not used: the hourly refresh missed a whole day. */
export const CACHE_MAX_AGE_MS = 26 * 60 * 60 * 1000;
/** Ids read per skill and level: the window a level's one question is chosen from. */
export const CACHE_PER_LEVEL = 8;

export type FallOver = "empty" | "stale" | "switch" | "spent" | "short" | "threw";

type Access = { maxDifficulty: number; practiceSet: boolean };
type Answer = {
  refreshed_at: string | null;
  generated_shown_at_fill: boolean | null;
  generated_shown_now: boolean;
  rows: [string, number, string][];
};

function fallOver(reason: FallOver, detail?: unknown): null {
  // one line per fall-over, so the live tail shows the rate and the reason (no student data)
  console.warn(`[daily 10] cache fall-over reason=${reason}`, ...(detail ? [String(detail)] : []));
  return null;
}

/** For each skill, one id per level: the first the student has not answered in that level's window,
 *  else the window's first. Null names a skill whose every candidate is answered (spent). */
export function chooseIds(
  rows: readonly [string, number, string][],
  skills: readonly string[],
  answered: Answered
): Map<string, string[]> | { spent: string } {
  const byLevel = new Map<string, string[]>();
  for (const [skill, level, id] of rows) {
    const key = `${skill}|${level}`;
    const list = byLevel.get(key) ?? [];
    list.push(id);
    byLevel.set(key, list);
  }
  const out = new Map<string, string[]>();
  for (const skill of skills) {
    const ids: string[] = [];
    let open = false;
    for (let level = 1; level <= 7; level++) {
      const window = byLevel.get(`${skill}|${level}`);
      if (!window?.length) continue;
      const fresh = window.find((id) => !answered.has(id));
      if (fresh) open = true;
      ids.push(fresh ?? window[0]);
    }
    if (ids.length && !open) return { spent: skill };
    out.set(skill, ids);
  }
  return out;
}

/** The cached bank for `first`, or null (logged) when the caller must use the full read. */
export async function loadCachedDailyBank(
  first: readonly string[],
  access: Access,
  answered: Answered,
  from: string = crypto.randomUUID(),
  now: number = Date.now()
): Promise<AdmittedBank | null> {
  try {
    const { data, error } = await createAdminClient().rpc(
      "daily_candidate_ids" as never,
      {
        p_pool: access.practiceSet ? "core" : "mastery",
        p_skills: [...first],
        p_from: from,
        p_per_level: CACHE_PER_LEVEL,
      } as never
    );
    if (error) return fallOver("threw", (error as { message?: string }).message);
    const answer = data as unknown as Answer;
    if (!answer?.refreshed_at) return fallOver("empty");
    if (now - Date.parse(answer.refreshed_at) > CACHE_MAX_AGE_MS) return fallOver("stale");
    if (answer.generated_shown_at_fill !== answer.generated_shown_now) return fallOver("switch");
    // a level above the plan's cap is never asked for (the core pool stops at 6 already)
    const rows = answer.rows.filter(([, level]) => level <= access.maxDifficulty);
    const chosen = chooseIds(rows, first, answered);
    if ("spent" in chosen) return fallOver("spent");
    const bank = await loadAdmittedBank(first, access.maxDifficulty, access.practiceSet, chosen, {
      answered,
    });
    if (
      skillsIn(bank, "reading") < DAILY_TEN_PER_SECTION ||
      skillsIn(bank, "math") < DAILY_TEN_PER_SECTION
    )
      return fallOver("short");
    return bank;
  } catch (error) {
    return fallOver("threw", error instanceof Error ? error.message : error);
  }
}
