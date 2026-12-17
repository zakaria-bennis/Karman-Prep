// Server only. One saved result per student (integrity_results), so the Students roster reads one
// row per student in one query and never runs the check (review, 2026-12-17). A result is made when
// a tutor or admin opens the student and answers came in since, or by the nightly job (job.ts).
//
// - A check that fails saves nothing and shows nothing (reads.ts); the row is written whole, in one
//   upsert, only after the check has finished, and a result saved earlier is set aside.
// - A saved result shows nothing once it is older than the 30 days shown, once its newest
//   evidence is, or once the rules have changed since (RULE_VERSION).
// - "Not an issue" works on the saved result as on the card: hidden for that person only, until
//   evidence newer than what they dismissed.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pages, ReadFailed, rows } from "./reads";
import { RULES } from "./signals";
import {
  check,
  DAY,
  db,
  dismissedThrough,
  forViewer,
  type Dishonesty,
  type Outcome,
  type Viewer,
} from "./load";

/** Raise by one whenever the rules (signals.ts, verdict.ts) change: older results then show
 *  nothing until made again. */
export const RULE_VERSION = 1;
/** A result not flagged is trusted this long before it is made again on opening the student. */
const TRUST_MS = DAY;

export type Saved = {
  student_id: string;
  flagged: boolean;
  latest_at: string | null;
  newest_seen: string;
  rule_version: number;
  computed_at: string;
  checked_at: string;
};

const ms = (iso: string | null | undefined) => (iso ? Date.parse(iso) : 0);

/** Whether a saved result may still be shown, before anyone's dismissals. */
export function shows(row: Saved, nowMs: number): boolean {
  const window = nowMs - RULES.showDays * DAY;
  return (
    row.flagged &&
    row.rule_version === RULE_VERSION &&
    ms(row.computed_at) >= window &&
    ms(row.latest_at) >= window
  );
}

/** The newest answer, page record or exam answer the student has, ms; 0 when none. */
export async function newestAnswer(d: SupabaseClient, clerkId: string): Promise<number> {
  const [run, kept, exam] = await Promise.all([
    rows<{ answered_at: string }>(
      d
        .from("quiz_run_responses")
        .select("answered_at, quiz_runs!inner(student_id)")
        .eq("quiz_runs.student_id", clerkId)
        .order("answered_at", { ascending: false })
        .limit(1),
      "newest answer"
    ),
    rows<{ updated_at: string }>(
      d
        .from("quiz_response_signals")
        .select("updated_at")
        .eq("student_id", clerkId)
        .order("updated_at", { ascending: false })
        .limit(1),
      "newest page record"
    ),
    rows<{ updated_at: string }>(
      d
        .from("exam_responses")
        .select("updated_at, exam_sittings!inner(student_id)")
        .eq("exam_sittings.student_id", clerkId)
        .order("updated_at", { ascending: false })
        .limit(1),
      "newest exam answer"
    ),
  ]);
  return Math.max(0, ms(run[0]?.answered_at), ms(kept[0]?.updated_at), ms(exam[0]?.updated_at));
}

async function readSaved(d: SupabaseClient, clerkId: string): Promise<Saved | null> {
  return (
    (
      await rows<Saved>(
        d.from("integrity_results").select("*").eq("student_id", clerkId).limit(1),
        "saved result"
      )
    )[0] ?? null
  );
}

/** Writes the whole result in one upsert; a failed write counts as a failed check. */
async function save(
  d: SupabaseClient,
  clerkId: string,
  out: Outcome,
  newest: number,
  nowMs: number
): Promise<void> {
  const now = new Date(nowMs).toISOString();
  const { error } = await d.from("integrity_results").upsert(
    {
      student_id: clerkId,
      flagged: out.flagged,
      evidence: out.evidence,
      latest_at: out.flagged ? new Date(out.latest).toISOString() : null,
      newest_seen: new Date(newest).toISOString(),
      rule_version: RULE_VERSION,
      computed_at: now,
      checked_at: now,
    },
    { onConflict: "student_id" }
  );
  if (error) throw new ReadFailed("saving the result");
}

/** A check that failed: no alert this time. A result saved earlier is set aside too (marked with
 *  no rule version, so it shows nothing and is made again next time), as it may be the very
 *  result the newer answers would clear. Nothing else of it changes. */
async function failed(d: SupabaseClient, clerkId: string, e: unknown): Promise<null> {
  if (!(e instanceof ReadFailed)) throw e;
  console.warn("[integrity] no alert this time, a read failed:", e.message);
  try {
    await d.from("integrity_results").update({ rule_version: 0 }).eq("student_id", clerkId);
  } catch {
    // shown or not, the next look makes it again
  }
  return null;
}

/** The card for one student as this viewer sees it, or null. Made again first when answers came in
 *  since the saved result, the rules changed, or it was flagged (the card needs its questions). */
export async function loadDishonesty(
  clerkId: string,
  opts: { classmates: boolean; viewer: Viewer; nowMs?: number }
): Promise<Dishonesty | null> {
  const d = db();
  const nowMs = opts.nowMs ?? Date.now();
  try {
    const [saved, newest] = await Promise.all([readSaved(d, clerkId), newestAnswer(d, clerkId)]);
    if (
      saved &&
      !saved.flagged &&
      saved.rule_version === RULE_VERSION &&
      ms(saved.newest_seen) >= newest &&
      ms(saved.computed_at) >= nowMs - TRUST_MS
    )
      return null;
    const out = await check(d, clerkId, { classmates: opts.classmates, card: true, nowMs });
    if (!out) return null;
    await save(d, clerkId, out, newest, nowMs);
    return forViewer(out, opts.viewer);
  } catch (e) {
    return failed(d, clerkId, e);
  }
}

/** Makes and saves one student's result, without classmates or the card (the nightly job). */
export async function refresh(
  d: SupabaseClient,
  clerkId: string,
  nowMs: number
): Promise<boolean | null> {
  try {
    const newest = await newestAnswer(d, clerkId);
    const out = await check(d, clerkId, { classmates: false, card: false, nowMs });
    if (!out) return null;
    await save(d, clerkId, out, newest, nowMs);
    return out.flagged;
  } catch (e) {
    return failed(d, clerkId, e);
  }
}

/** Which of these students the roster marks for this viewer: saved results only, one query, never
 *  a check. A failed read marks no one. */
export async function rosterFlags(
  ids: readonly string[],
  viewer: Viewer,
  nowMs = Date.now()
): Promise<string[]> {
  if (ids.length === 0) return [];
  try {
    const found = await pages<
      Saved & { integrity_dismissals: { through: string; dismissed_by: string | null }[] }
    >(
      (from, to) =>
        db()
          .from("integrity_results")
          .select(
            "student_id, flagged, latest_at, newest_seen, rule_version, computed_at, checked_at, integrity_dismissals(through, dismissed_by)"
          )
          .in("student_id", [...ids])
          .eq("flagged", true)
          .order("student_id")
          .range(from, to),
      "saved results"
    );
    const marked = new Set(
      found
        .filter(
          (r) =>
            shows(r, nowMs) &&
            ms(r.latest_at) > dismissedThrough(r.integrity_dismissals ?? [], viewer.userId)
        )
        .map((r) => r.student_id)
    );
    return ids.filter((id) => marked.has(id));
  } catch (e) {
    if (!(e instanceof ReadFailed)) throw e;
    console.warn("[integrity] roster marks no one this time:", e.message);
    return [];
  }
}
