/*
 * Server only. A run is finished by one request (note d, 2026-12-05). Two requests can finish the
 * same run (two tabs sending the last answers at once). Each works out the whole finish first,
 * writing nothing (the result, and its writes as absolute values beside the values they were worked
 * out from). Then one claims the run: a guarded write of a marker, `result = { finishing }`, only
 * while the run is open and has no marker, with the plan inside it. Only the request that claimed it
 * applies the writes (levels, set counts, reviews, coins) and then writes the result, guarded by its
 * own claim. The other request writes nothing and returns the run as stored.
 *
 * Every write is checked: a level, set count or review row is written only if it is still as the
 * plan read it, so a request that stalled (a slow database) never writes older values over newer
 * ones, and coins are banked once by key. A write that fails does not stop the finish: the run is
 * finished with what was saved, and coins that could not be banked are kept unpaid in the result
 * for the later payer (unpaid-coins.ts). So the student always gets their ending (review of PR 411,
 * 2026-12-06).
 *
 * A request that stops after claiming (the server died) leaves the marker. After STALE_MS another
 * request may take the claim over and apply the plan stored in the marker, not its own; the checks
 * leave alone whatever the first request wrote already. Until then the client asks again (a run
 * that is `finishing`, run-types.ts). No migration: the marker lives in `result`, which an open run
 * never uses; the run store hides it (run-store.ts, toRecord). The finish is worked out in
 * finish-run.ts.
 */
import type { SavedCard } from "./run-cards";
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { LevelState } from "@/lib/levels/rules";
import { loadStoredLevels, saveLevels } from "@/lib/levels/server";
import { withFirstTries } from "@/lib/coins/earn";
import { bankRunCoins } from "@/lib/play/server/first-tries";
import { readStored72Read, saveLevels72 } from "@/lib/play/server/levels72";
import type { PlayWrites } from "@/lib/play/server/plan-play";
import { loadReviews, saveReviewRows } from "@/lib/play/server/reviews";
import type { RunResult } from "./run-types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How old a claim must be before another request may take it over. Every write is checked, so a
 *  takeover while the first request is only slow still counts nothing twice. */
export const STALE_MS = 30_000;

/** Everything a finish writes, worked out before the run is claimed. */
export type FinishPlan = {
  result: RunResult;
  /** Domain quiz, diagnostic: each sub-skill's level after, and as read before. */
  levels: { skillId: string; before: LevelState | null; after: LevelState }[];
  /** A portal run's writes (plan-play.ts); null for other runs. */
  play: PlayWrites | null;
};

type Claim = { at: string; by: string; plan: FinishPlan };

/** This request's claim on the run, with the plan to apply (a stale claim taken over brings its own
 *  plan), or null when another request holds it or the run is finished. */
export async function claimFinish(
  runId: string,
  studentId: string,
  plan: FinishPlan,
  now = new Date()
): Promise<{ token: string; plan: FinishPlan } | null> {
  const token = crypto.randomUUID();
  const mine = (p: FinishPlan) => ({ finishing: { at: now.toISOString(), by: token, plan: p } });
  const open = () =>
    db()
      .from("quiz_runs")
      .update({ result: mine(plan) })
      .eq("id", runId)
      .eq("student_id", studentId)
      .is("completed_at", null);
  const { data, error } = await open().is("result", null).select("id");
  if (error) throw new Error("Run could not be saved");
  if (data?.length) return { token, plan };
  const { data: row, error: readError } = await db()
    .from("quiz_runs")
    .select("completed_at, result")
    .eq("id", runId)
    .eq("student_id", studentId)
    .maybeSingle();
  if (readError) throw new Error("Saved run could not be loaded");
  const held = (row?.result as { finishing?: Claim } | null)?.finishing;
  if (!row || row.completed_at || !held) return null;
  if (now.getTime() - Date.parse(held.at) < STALE_MS) return null;
  // stale: the request that claimed it stopped. Take it over, keeping its plan, which may be
  // partly applied already
  const { data: taken, error: takeError } = await db()
    .from("quiz_runs")
    .update({ result: mine(held.plan) })
    .eq("id", runId)
    .eq("student_id", studentId)
    .is("completed_at", null)
    .eq("result->finishing->>by", held.by)
    .select("id");
  if (takeError) throw new Error("Run could not be saved");
  return taken?.length ? { token, plan: held.plan } : null;
}

/** Applies a claimed run's writes, each only where the row is still as the plan read it, and
 *  returns the result to save. Never throws: a group whose rows cannot be read, or whose write
 *  fails, is left unsaved (logged), and coins that cannot be banked are kept unpaid in the result,
 *  so the run is still finished. */
export async function applyPlan(
  runId: string,
  studentId: string,
  plan: FinishPlan
): Promise<RunResult> {
  const quiet = <T>(read: Promise<T>) => read.catch(() => null);
  const [levels, levels72, reviews] = await Promise.all([
    plan.levels.length ? quiet(loadStoredLevels(studentId)) : null,
    plan.play?.levels72.length ? quiet(readStored72Read(studentId)) : null,
    plan.play?.reviews.length ? quiet(loadReviews(studentId)) : null,
  ]);
  const levelRows = levels
    ? plan.levels.filter((l) => sameLevel(levels.get(l.skillId) ?? null, l.before))
    : [];
  const rows72 = levels72
    ? (plan.play?.levels72 ?? []).filter((l) => {
        const now = levels72.get(l.skillId) ?? null;
        return (
          (now?.level ?? null) === (l.before?.level ?? null) &&
          now?.sets === l.before?.sets &&
          (now?.atRisk ?? false) === (l.before?.atRisk ?? false)
        );
      })
    : [];
  const reviewRows = reviews
    ? (plan.play?.reviews ?? []).filter((r) => {
        const now = reviews.find((s) => s.skillId === r.skillId) ?? null;
        return now?.step === r.before?.step && now?.dueOn === r.before?.dueOn;
      })
    : [];
  const unread = [
    plan.levels.length && !levels && "levels",
    plan.play?.levels72.length && !levels72 && "Library skill levels",
    plan.play?.reviews.length && !reviews && "reviews",
  ].filter(Boolean);
  if (unread.length) console.error("[finish] not saved, could not be read:", unread.join(", "));
  await Promise.all([
    attempt("levels", () =>
      saveLevels(studentId, new Map(levelRows.map((l) => [l.skillId, l.after])))
    ),
    attempt("Library skill levels", () =>
      saveLevels72(
        studentId,
        rows72.map((l) => ({ skillId: l.skillId, ...l.after }))
      )
    ),
    attempt("reviews", () => saveReviewRows(studentId, reviewRows)),
  ]);
  return withCoins(runId, studentId, plan);
}

/** The result with the run's coins banked once by key, or, when they cannot be banked and are not
 *  held already, kept unpaid for the later payer (the pattern of an unread multiplier). The first tries are
 *  banked in the same write (first-tries.ts); one that fails leaves them to the skills' next try. */
async function withCoins(runId: string, studentId: string, plan: FinishPlan): Promise<RunResult> {
  const coins = plan.play?.coins;
  const result = plan.result;
  if (!coins || !result.play) return result;
  const { held, tries } = await bankRunCoins(studentId, runId, coins, plan.play?.firstTries ?? []);
  if (held)
    return {
      ...result,
      play: { ...result.play, coins: withFirstTries(result.play.coins, tries) },
    };
  console.error("[finish] run coins kept unpaid: the bank write failed", coins.key);
  const { lines: _shown, ...shown } = result.play.coins;
  return {
    ...result,
    play: {
      ...result.play,
      coins: {
        ...shown,
        total: 0,
        lines: [],
        unpaid: {
          ...shown.unpaid,
          day: coins.day,
          source: coins.source,
          lines: coins.earned.lines,
        },
      },
    },
  };
}

async function attempt(what: string, write: () => Promise<unknown>): Promise<void> {
  try {
    await write();
  } catch (error) {
    console.error("[finish] not saved:", what, error instanceof Error ? error.message : error);
  }
}

/** Writes the finished run's result, only while this request still holds its claim. False when it
 *  does not (it was taken over as stale): the run as stored stands. */
export async function completeFinish(
  runId: string,
  studentId: string,
  token: string,
  completedAt: string,
  result: RunResult,
  /** The run's questions as they are kept from now on, when that is fewer (run-cards.ts keptCards). */
  snapshots?: readonly SavedCard[]
): Promise<boolean> {
  const { data, error } = await db()
    .from("quiz_runs")
    .update({ completed_at: completedAt, result, ...(snapshots ? { snapshots } : {}) })
    .eq("id", runId)
    .eq("student_id", studentId)
    .is("completed_at", null)
    .eq("result->finishing->>by", token)
    .select("id");
  if (error) throw new Error("Run could not be saved");
  return !!data?.length;
}

function sameLevel(a: LevelState | null, b: LevelState | null): boolean {
  if (!a || !b) return a === b;
  return (
    a.level === b.level &&
    a.run === b.run &&
    a.answered === b.answered &&
    a.lastPracticedAt === b.lastPracticedAt
  );
}
