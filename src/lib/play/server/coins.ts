/*
 * Server only. Banking the coins an activity earned (student_coin_awards, migration 20261122040000),
 * the balance a student holds, and the challenge multiplier from their challenge answers. Coins are a
 * reward, not a record: nothing here ever throws into a quiz.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { readAll } from "@/lib/db/read-all";
import { challengeDayKey } from "@/lib/daily-challenge/selection";
import { earnedOf, loadAwards, loadOldBoxes, loadRewardRow } from "@/lib/portal/rewards";
import type { CoinActivity, Earned } from "@/lib/coins/earn";
import { challengeDaysOf, multiplierOn, type ChallengeDay } from "@/lib/coins/multiplier";
import type { PlayCoins } from "../types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** Banks an activity's coins once (the key is unique). True when they were banked now. `oldKey`:
 *  the same award's key before day keys named the student (coins/award-keys.ts); held by this
 *  student, it counts as banked. DELETE the `oldKey` check the day after PR 384 is deployed (not
 *  deployed as of 2026-12-03): from then on no old-shape key can match the day being banked. `ask`: which
 *  finish these coins were asked for, kept with them (paidForAsk). */
export async function bankCoins(
  clerkId: string,
  key: string,
  source: CoinActivity,
  earned: Earned,
  oldKey?: string,
  ask?: string
): Promise<boolean> {
  if (earned.total <= 0) return false;
  try {
    if (oldKey) {
      const { data: held, error: heldError } = await db()
        .from("student_coin_awards")
        .select("award_key")
        .eq("award_key", oldKey)
        .eq("student_id", clerkId)
        .maybeSingle();
      if (heldError) throw heldError;
      if (held) return false;
    }
    const { data, error } = await db()
      .from("student_coin_awards")
      .upsert(
        {
          award_key: key,
          student_id: clerkId,
          coins: Math.min(100000, Math.round(earned.total)),
          source,
          detail: {
            lines: earned.lines,
            multiplier: earned.multiplier,
            ...(ask ? { ask } : {}),
          },
        },
        { onConflict: "award_key", ignoreDuplicates: true }
      )
      .select("award_key");
    if (error) throw error;
    return !!data?.length;
  } catch (error) {
    console.error("[play] coins not banked", error instanceof Error ? error.message : error);
    return false;
  }
}

/** What this same ask was paid already: its answer was lost on the way back, and the screen asks again.
 *  Null when the award under this key was for another finish, is not there, or cannot be read. */
export async function paidForAsk(
  clerkId: string,
  key: string,
  ask: string
): Promise<Earned | null> {
  const { data, error } = await db()
    .from("student_coin_awards")
    .select("coins, detail")
    .eq("award_key", key)
    .eq("student_id", clerkId)
    .maybeSingle();
  if (error) console.error("[play] coins already banked not read", error.message);
  const row = data as {
    coins: number;
    detail: Pick<Earned, "lines" | "multiplier"> & { ask?: string };
  } | null;
  if (!row || row.detail.ask !== ask) return null;
  return { total: row.coins, lines: row.detail.lines, multiplier: row.detail.multiplier };
}

/** How many earlier days this student banked the strategy quiz for this skill: the same questions
 *  answered again, so the repeat rule (coins/earn.ts) shrinks the pay. Null when unreadable: nothing
 *  is banked then, or a repeat would pay in full (reliability A8). */
export async function strategyDaysBanked(clerkId: string, skillId: string): Promise<number | null> {
  const { count, error } = await db()
    .from("student_coin_awards")
    .select("award_key", { count: "exact", head: true })
    .eq("student_id", clerkId)
    .eq("source", "strategy")
    .like("award_key", `strategy:${skillId}:%`);
  return error ? null : (count ?? 0);
}

/** The coins a student holds now: everything earned less what was spent. */
export const coinBalance = async (clerkId: string): Promise<number> =>
  (await walletRead(clerkId)).coins;

/** Those coins, and the key of every award they came from (portal/rewards.ts): null when unread. */
export async function walletRead(
  clerkId: string
): Promise<{ coins: number; keys: string[] | null }> {
  try {
    const client = db();
    const [awards, row, boxes] = await Promise.all([
      loadAwards(client, clerkId),
      loadRewardRow(client, clerkId),
      loadOldBoxes(client, clerkId),
    ]);
    return {
      coins: Math.max(0, earnedOf(awards, Date.now()) - boxes - row.spent),
      keys: awards.map((a) => a.awardKey),
    };
  } catch {
    return { coins: 0, keys: null };
  }
}

/** One challenge answer as kept: enough for the days and the multiplier, and for today's ending. */
export type ChallengeAnswerRow = {
  day: string;
  is_correct: boolean;
  subject: "math" | "reading";
  question_id: string;
  student_answer: string;
};

/** Every day the student answered a challenge question, with each answer right or wrong. */
export async function challengeDays(clerkId: string): Promise<ChallengeDay[]> {
  return challengeDaysOf(await challengeAnswerRows(clerkId));
}

/** Every challenge answer this student gave, oldest day first, in one read (the challenge opens on
 *  it: the days for the multiplier and today's answers for the ending). Unreadable reads as none. */
export async function challengeAnswerRows(clerkId: string): Promise<ChallengeAnswerRow[]> {
  return (await challengeAnswerRowsRead(clerkId)) ?? [];
}

/** Every challenge answer, or null when they could not be read (for what banks coins). */
async function challengeAnswerRowsRead(clerkId: string): Promise<ChallengeAnswerRow[] | null> {
  // every answer, a page at a time (one read stops at 1,000 rows: read-all.ts); one per subject a day
  return readAll<ChallengeAnswerRow>((from, to) =>
    db()
      .from("daily_challenge_answers")
      .select("day, is_correct, subject, question_id, student_answer")
      .eq("student_id", clerkId)
      .order("day", { ascending: true })
      .order("subject", { ascending: true })
      .range(from, to)
  ).catch((e: unknown) => {
    console.error("[play] challenge answers not read", (e as Error)?.message);
    return null;
  });
}

/** Days kept with a Streak saver (student_streak_saves, migration 20261122040200). A table not
 *  there yet reads as none; any other failure reads as none too (for what only shows, not banks). */
export async function savedDays(clerkId: string): Promise<string[]> {
  return (await savedDaysRead(clerkId)) ?? [];
}

/** The table not there yet (Postgres and PostgREST's codes): no saver was ever kept. */
const NO_TABLE = new Set(["42P01", "PGRST205"]);

/** Days kept with a Streak saver, or null when they could not be read. Coins are banked once under
 *  a one-time key, and saver days fill streak gaps, so a failed read would bank a lower multiplier
 *  for good: banking skips on null and the next open banks it (data audit review, 2026-12-04). */
export async function savedDaysRead(clerkId: string): Promise<string[] | null> {
  const { data, error } = await db()
    .from("student_streak_saves")
    .select("day")
    .eq("student_id", clerkId)
    .limit(1000)
    .then(
      (r) => r,
      (e: unknown) => ({ data: null, error: { code: undefined, message: String(e) } })
    );
  if (error) {
    if (NO_TABLE.has(String((error as { code?: string }).code))) return [];
    console.error("[play] streak saves not read", (error as { message?: string }).message);
    return null;
  }
  return ((data ?? []) as { day: string }[]).map((r) => r.day);
}

/** True when this award key is banked already (a failed read: false, so banking tries; the
 *  insert itself is once-only). */
export async function coinsBanked(clerkId: string, key: string): Promise<boolean> {
  const { count, error } = await db()
    .from("student_coin_awards")
    .select("award_key", { count: "exact", head: true })
    .eq("award_key", key)
    .eq("student_id", clerkId)
    .then(
      (r) => r,
      () => ({ count: null, error: true })
    );
  return !error && (count ?? 0) > 0;
}

/** The challenge days and the Streak saver days, or null when either could not be read. They set
 *  coins banked once under a one-time key, so a failed read must bank nothing rather than a smaller
 *  award for good (data audit review, 2026-12-05). */
export async function multiplierFacts(
  clerkId: string
): Promise<{ days: ChallengeDay[]; saved: string[] } | null> {
  const [rows, saved] = await Promise.all([
    challengeAnswerRowsRead(clerkId),
    savedDaysRead(clerkId),
  ]);
  return rows && saved ? { days: challengeDaysOf(rows), saved } : null;
}

/** The challenge multiplier now (x1 to x3), or null when it could not be read. */
export async function currentMultiplierRead(
  clerkId: string,
  now = new Date()
): Promise<number | null> {
  const facts = await multiplierFacts(clerkId);
  return facts && multiplierOn(facts.days, challengeDayKey(now), facts.saved);
}

/** A finished run's multiplier: the one it banked at, or, its coins still unpaid, its day's (null
 *  when that cannot be read yet). A Second chance pays at it. */
export async function runMultiplier(clerkId: string, coins: PlayCoins): Promise<number | null> {
  if (!coins.unpaid) return coins.multiplier;
  const facts = await multiplierFacts(clerkId);
  return facts && multiplierOn(facts.days, coins.unpaid.day, facts.saved);
}

/** Coins to bank once under a key (a finished run's, applied by the request that claimed it), and
 *  the day they are kept unpaid under when the bank write fails (unpaid-coins.ts pays them). */
export type RunBank = { key: string; source: CoinActivity; earned: Earned; day: string };

/** A finished run's coins as the ending shows them, and what to bank. Writes nothing: the request
 *  that claims the run banks them (finish-run.ts), once under its key. With the multiplier unread
 *  nothing is banked or shown, and the lines (at x1) are kept as unpaid, banked later at `day`'s
 *  multiplier (unpaid-coins.ts). */
export function runCoinsOf(
  key: string,
  source: CoinActivity,
  earned: Earned,
  multiplier: number | null,
  day: string
): { shown: Pick<PlayCoins, "total" | "lines" | "unpaid">; bank: RunBank | null } {
  if (multiplier === null) {
    console.error("[play] coins kept unpaid: a multiplier, streak or repeat could not be read");
    return {
      shown: { total: 0, lines: [], unpaid: { day, source, lines: earned.lines } },
      bank: null,
    };
  }
  return {
    shown: { total: earned.total, lines: earned.lines },
    bank: { key, source, earned, day },
  };
}
