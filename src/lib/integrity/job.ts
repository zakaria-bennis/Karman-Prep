// Server only. The nightly job that keeps the saved results (saved.ts) fresh for the roster. It
// rides on the every-2-minutes cron (src/app/api/cron/retry-failed-emails), like the parent emails
// and the message assistant, and works only between JOB_HOURS (UTC), a few students a run, so each
// run stays far inside a Worker's limits. It keeps no state of its own: each student's row says
// when it was last looked at, so a run that stops early is picked up by the next one.
//
// Who it looks at: students with a set or an exam started in the last two days, and every flagged
// result. A student looked at in the last 20 hours is skipped; one not flagged with no new answers
// since the saved result only has its look time moved on; the rest are checked and saved, oldest
// look first. Off, with no
// reads at all, while the switch is off. Never throws.
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { chunks } from "@/lib/tutor-portal/paged";
import { DAY, db } from "./load";
import { pages, rows } from "./reads";
import { newestAnswer, refresh, RULE_VERSION, type Saved } from "./saved";
import { DISHONESTY_CHECK_ON } from "./switch";

/** 07:00 to 09:00 UTC: night across the Americas; 60 runs of the 2-minute cron. */
export const JOB_HOURS = [7, 9] as const;
/** Checks made in one run at most, and the time a run may spend. */
export const JOB_CHECKS = 6;
const JOB_LOOKS = 40;
const JOB_BUDGET_MS = 15_000;
const LOOKED_RECENTLY_MS = 20 * 3_600_000;

export async function runIntegrityJobNow(
  nowMs = Date.now(),
  on = DISHONESTY_CHECK_ON
): Promise<{ checked: number; unchanged: number } | null> {
  if (!on) return null;
  const hour = new Date(nowMs).getUTCHours();
  if (hour < JOB_HOURS[0] || hour >= JOB_HOURS[1]) return null;
  try {
    return await run(db(), nowMs);
  } catch (error) {
    console.error("[integrity] job stopped:", error instanceof Error ? error.message : error);
    return null;
  }
}

async function run(d: SupabaseClient, nowMs: number) {
  const started = Date.now();
  const since = new Date(nowMs - 2 * DAY).toISOString();
  const [runs, exams, flagged] = await Promise.all([
    pages<{ student_id: string }>(
      (from, to) =>
        d
          .from("quiz_runs")
          .select("student_id")
          .gte("started_at", since)
          .order("id")
          .range(from, to),
      "recent sets"
    ),
    pages<{ student_id: string }>(
      (from, to) =>
        d
          .from("exam_sittings")
          .select("student_id")
          .gte("started_at", since)
          .order("id")
          .range(from, to),
      "recent exams"
    ),
    // flagged results are checked again every night even with nothing new, as the 30 days shown
    // move on and can clear them
    pages<{ student_id: string }>(
      (from, to) =>
        d
          .from("integrity_results")
          .select("student_id")
          .eq("flagged", true)
          .order("student_id")
          .range(from, to),
      "flagged results"
    ),
  ]);
  const ids = [...new Set([...runs, ...exams, ...flagged].map((r) => r.student_id))];
  const saved = new Map<string, Saved>();
  for (const part of chunks(ids, 200))
    for (const r of await rows<Saved>(
      d
        .from("integrity_results")
        .select(
          "student_id, flagged, latest_at, newest_seen, rule_version, computed_at, checked_at"
        )
        .in("student_id", part),
      "saved results"
    ))
      saved.set(r.student_id, r);

  const lookedAt = (id: string) => Date.parse(saved.get(id)?.checked_at ?? "") || 0;
  const due = ids
    .filter((id) => lookedAt(id) < nowMs - LOOKED_RECENTLY_MS)
    .sort((a, b) => lookedAt(a) - lookedAt(b) || a.localeCompare(b))
    .slice(0, JOB_LOOKS);

  let checked = 0;
  let unchanged = 0;
  for (const id of due) {
    if (checked >= JOB_CHECKS || Date.now() - started > JOB_BUDGET_MS) break;
    const row = saved.get(id);
    if (row && !row.flagged && row.rule_version === RULE_VERSION) {
      const newest = await newestAnswer(d, id);
      if (newest <= Date.parse(row.newest_seen)) {
        const { error } = await d
          .from("integrity_results")
          .update({ checked_at: new Date(nowMs).toISOString() })
          .eq("student_id", id);
        if (error) throw new Error("could not move the look time on");
        unchanged++;
        continue;
      }
    }
    // a failed check saves nothing; the student stays due and the next run tries again
    await refresh(d, id, nowMs);
    checked++;
  }
  return { checked, unchanged };
}
