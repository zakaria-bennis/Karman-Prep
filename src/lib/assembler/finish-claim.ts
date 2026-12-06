/*
 * Server only. A run is finished by one request (note d, 2026-12-05). Two requests can finish the
 * same run (two tabs sending the last answers at once). Each works out the whole finish first,
 * writing nothing (the result, and its writes as absolute values beside the values they were worked
 * out from). Then one claims the run: a guarded write of a marker, `result = { finishing }`, only
 * while the run is open and has no marker, with the plan inside it. Only the request that claimed it
 * applies the writes (levels, set counts, reviews, coins) and then writes the result, guarded by its
 * own claim. The other request writes nothing and returns the run as stored.
 *
 * A request that stops after claiming (the server died) leaves the marker. After STALE_MS another
 * request may take the claim over: it applies the plan stored in the marker, not its own, writing
 * only rows still as the plan read them (a row already written, or changed since by something newer,
 * is left alone), and coins once by key. So nothing counts twice and nothing newer is written over.
 * No migration: the marker lives in `result`, which an open run never uses; the run store hides it
 * (run-store.ts, toRecord). The finish itself is worked out in finish-run.ts.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import type { LevelState } from "@/lib/levels/rules";
import { loadStoredLevels, saveLevels } from "@/lib/levels/server";
import { bankCoins, coinsBanked } from "@/lib/play/server/coins";
import { readStored72Read, saveLevels72 } from "@/lib/play/server/levels72";
import type { PlayWrites } from "@/lib/play/server/plan-play";
import { loadReviews, saveReviewRows } from "@/lib/play/server/reviews";
import type { RunResult } from "./run-types";

const db = () => createAdminClient() as unknown as SupabaseClient;

/** How old a claim must be before another request may take it over. */
export const STALE_MS = 60_000;

/** Everything a finish writes, worked out before the run is claimed. */
export type FinishPlan = {
  result: RunResult;
  /** Domain quiz, full test, diagnostic: each sub-skill's level after, and as read before. */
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
): Promise<{ token: string; plan: FinishPlan; takenOver: boolean } | null> {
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
  if (data?.length) return { token, plan, takenOver: false };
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
  return taken?.length ? { token, plan: held.plan, takenOver: true } : null;
}

/** Applies a claimed run's writes. A claim taken over writes only rows still as the plan read them.
 *  Throws when a write fails: the claim stays, and goes stale, so the finish is applied again. */
export async function applyPlan(studentId: string, plan: FinishPlan, takenOver: boolean) {
  const [levels, levels72, reviews] = takenOver
    ? await Promise.all([
        plan.levels.length ? loadStoredLevels(studentId) : null,
        plan.play?.levels72.length ? readStored72Read(studentId) : null,
        plan.play?.reviews.length ? loadReviews(studentId) : null,
      ])
    : [null, null, null];
  if (takenOver && plan.play?.levels72.length && !levels72)
    throw new Error("Skill levels could not be loaded");
  const levelRows = plan.levels.filter(
    (l) => !takenOver || sameLevel(levels?.get(l.skillId) ?? null, l.before)
  );
  const rows72 = (plan.play?.levels72 ?? []).filter((l) => {
    if (!takenOver) return true;
    const now = levels72!.get(l.skillId) ?? null;
    return (now?.level ?? null) === (l.before?.level ?? null) && now?.sets === l.before?.sets;
  });
  const reviewRows = (plan.play?.reviews ?? []).filter((r) => {
    if (!takenOver) return true;
    const now = reviews?.find((s) => s.skillId === r.skillId) ?? null;
    return now?.step === r.before?.step && now?.dueOn === r.before?.dueOn;
  });
  await saveLevels(studentId, new Map(levelRows.map((l) => [l.skillId, l.after])));
  await saveLevels72(
    studentId,
    rows72.map((l) => ({ skillId: l.skillId, ...l.after }))
  );
  await saveReviewRows(studentId, reviewRows);
  // coins once by key; not banked and not held: the claim stays and the finish is applied again
  const coins = plan.play?.coins;
  if (
    coins &&
    coins.earned.total > 0 &&
    !(await bankCoins(studentId, coins.key, coins.source, coins.earned)) &&
    !(await coinsBanked(studentId, coins.key))
  )
    throw new Error("Run coins could not be banked");
}

/** Writes the finished run's result, only while this request still holds its claim. False when it
 *  does not (it was taken over as stale): the run as stored stands. */
export async function completeFinish(
  runId: string,
  studentId: string,
  token: string,
  completedAt: string,
  result: RunResult
): Promise<boolean> {
  const { data, error } = await db()
    .from("quiz_runs")
    .update({ completed_at: completedAt, result })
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
