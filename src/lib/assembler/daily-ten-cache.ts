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
 *   late     the start has too little time left for the cached path (it goes straight to the full read)
 * (A short ten after picking is the caller's fall-over: daily-ten-run.ts.)
 */
import { DAILY_TEN_PER_SECTION } from "@/lib/daily-ten/select";
import { startEndsAt } from "@/lib/perf/start-timing";
import { MIN_READ_MS } from "@/lib/supabase/queries/catalog-pool-rows";
import { createAdminClient } from "@/lib/supabase/server";
import { loadAdmittedBank, type AdmittedBank } from "./bank";
import { skillsIn, START_AFTER_BANK_MS } from "./daily-ten-bank";
import type { Answered } from "./variant-family";

/** A fill older than this is not used: the daily refresh missed a day. */
export const CACHE_MAX_AGE_MS = 26 * 60 * 60 * 1000;
/** The most the cached path may take, from its first read: past it, it falls over and leaves the rest
 *  of the start's time to today's read (a spent student pays little before falling over). */
export const CACHE_BUDGET_MS = 2000;
/** Ids read per skill and level: the window a level's one question is chosen from. */
export const CACHE_PER_LEVEL = 8;

export type FallOver = "empty" | "stale" | "switch" | "spent" | "short" | "threw" | "late";

type Access = { maxDifficulty: number; practiceSet: boolean };
type Answer = {
  refreshed_at: string | null;
  generated_shown_at_fill: boolean | null;
  generated_shown_now: boolean;
  rows: [string, number, string][];
};

function fallOver(reason: FallOver, detail?: unknown): null {
  // one line per fall-over, so the live tail shows the rate and the reason (no student data); a thrown
  // error is logged whole, so a coding error is not hidden behind "threw"
  console.warn(`[daily 10] cache fall-over reason=${reason}`, ...(detail ? [detail] : []));
  return null;
}

/** `work`, or a rejection at `deadline` (the request is aborted then). */
async function before<T>(
  deadline: number,
  work: (signal: AbortSignal) => PromiseLike<T>
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(work(controller.signal)),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => {
            controller.abort();
            reject(new Error("the cached path ran out of time"));
          },
          Math.max(0, deadline - Date.now())
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** A cached candidate as the picker sees it. Its family is not known until its question is read: each
 *  stands for its own here, and the picker runs again on the read questions with their real families
 *  (daily-ten-run.ts), so a family is still never repeated in the ten. */
export type CacheCandidate = {
  questionId: string;
  skillId: string;
  difficulty: number;
  family: string;
  answeredAt: string | null;
};
/** The Daily 10 picker (selectDailyTen with the start's skills, seed and cap). */
export type Select = (
  candidates: ReadonlyMap<string, readonly CacheCandidate[]>
) => readonly { questionId: string; skillId: string }[];

/** The cache's rows as the picker's candidates, by skill. `spent` names a skill whose every candidate
 *  the student has answered. */
export function candidatesOf(
  rows: readonly [string, number, string][],
  answered: Answered
): { bySkill: Map<string, CacheCandidate[]>; spent: string | null } {
  const bySkill = new Map<string, CacheCandidate[]>();
  for (const [skillId, level, questionId] of rows) {
    const list = bySkill.get(skillId) ?? [];
    // when the student answered it (a Map of id to time, as the start's history is), else a time
    // that still ranks it as answered
    const at = answered.has(questionId)
      ? ((answered as { get?: (id: string) => unknown }).get?.(questionId) as string | undefined) ||
        "1970-01-01T00:00:00Z"
      : null;
    list.push({
      questionId,
      skillId,
      difficulty: level,
      family: `cache:${questionId}`,
      answeredAt: at,
    });
    bySkill.set(skillId, list);
  }
  const spent = [...bySkill].find(([, list]) => list.every((c) => c.answeredAt))?.[0] ?? null;
  return { bySkill, spent };
}

/** The ids to read: the picker's ten, and a spare for each, which is the picker's choice again with
 *  the ten taken out (so the next best in the same skill). The picker ranks never-answered first, so a
 *  spare is a fresh question whenever the skill's cached window still holds one; a fresh question
 *  outside the window (8 a level) is not seen, and the spare may then be one the student answered.
 *  One more from each skill the ten passed over, so a ten whose questions turn out to ask one Library
 *  skill twice has another skill to go to (daily-ten/select.ts). */
export function idsToRead(
  bySkill: ReadonlyMap<string, readonly CacheCandidate[]>,
  select: Select
): Map<string, string[]> {
  const picks = select(bySkill);
  const taken = new Set(picks.map((p) => p.questionId));
  const rest = new Map(
    [...bySkill].map(([skill, list]) => [skill, list.filter((c) => !taken.has(c.questionId))])
  );
  const spares = select(rest);
  const picked = new Set(picks.map((p) => p.skillId));
  const others = select(new Map([...bySkill].filter(([skill]) => !picked.has(skill))));
  const out = new Map<string, string[]>();
  for (const p of [...picks, ...spares, ...others])
    out.set(p.skillId, [...new Set([...(out.get(p.skillId) ?? []), p.questionId])]);
  return out;
}

/** The cached bank for `first`, or null (logged) when the caller must use the full read. `select` is
 *  the start's picker: it chooses first, and only its ten and their spares are read. */
export async function loadCachedDailyBank(
  first: readonly string[],
  access: Access,
  answered: Answered,
  select: Select,
  from: string = crypto.randomUUID(),
  now: number = Date.now()
): Promise<AdmittedBank | null> {
  // one budget for the whole cached path, from its first read, and never past the start's own end
  // less the reserve the rest of the start needs (as loadDailyBank)
  const ends = startEndsAt();
  const deadline = Math.min(
    Date.now() + CACHE_BUDGET_MS,
    ends === undefined ? Infinity : ends - START_AFTER_BANK_MS
  );
  if (deadline - Date.now() < MIN_READ_MS) return fallOver("late");
  try {
    const { data, error } = await before(deadline, (signal) =>
      createAdminClient()
        .rpc(
          "daily_candidate_ids" as never,
          {
            p_pool: access.practiceSet ? "core" : "mastery",
            p_skills: [...first],
            p_from: from,
            p_per_level: CACHE_PER_LEVEL,
          } as never
        )
        .abortSignal(signal)
    );
    if (error) return fallOver("threw", (error as { message?: string }).message);
    const answer = data as unknown as Answer;
    if (!answer?.refreshed_at) return fallOver("empty");
    if (now - Date.parse(answer.refreshed_at) > CACHE_MAX_AGE_MS) return fallOver("stale");
    if (answer.generated_shown_at_fill !== answer.generated_shown_now) return fallOver("switch");
    // a level above the plan's cap is never asked for (the core pool stops at 6 already)
    const rows = answer.rows.filter(([, level]) => level <= access.maxDifficulty);
    const { bySkill, spent } = candidatesOf(rows, answered);
    if (spent) return fallOver("spent");
    const chosen = idsToRead(bySkill, select);
    const bank = await loadAdmittedBank(
      [...chosen.keys()],
      access.maxDifficulty,
      access.practiceSet,
      chosen,
      { answered, deadline }
    );
    if (
      skillsIn(bank, "reading") < DAILY_TEN_PER_SECTION ||
      skillsIn(bank, "math") < DAILY_TEN_PER_SECTION
    )
      return fallOver("short");
    return bank;
  } catch (error) {
    return fallOver("threw", error);
  }
}
