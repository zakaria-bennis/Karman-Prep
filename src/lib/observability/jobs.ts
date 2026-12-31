import "server-only";
/*
 * When each scheduled job last ran, and whether it went well (job_runs). Written after every run (./cron.ts), read by
 * Admin, Settings and by Today, which says when one fails or has stopped running.
 */
import { untypedAdmin } from "@/lib/school/db";

const MIN = 60_000;
const HOUR = 60 * MIN;
/** The jobs of wrangler.toml, in the founder's words, and how often each runs. */
export const JOBS: Record<string, { name: string; every: number; often: string }> = {
  "retry-failed-emails": { name: "Emails and alerts", every: 2 * MIN, often: "Every 2 minutes" },
  "trial-reminders": { name: "Reminders and transcripts", every: HOUR, often: "Every hour" },
  "sync-sat-dates": { name: "SAT dates", every: 24 * HOUR, often: "Every day" },
  "cohort-setup-reminder": { name: "Class set-up check", every: 24 * HOUR, often: "Every day" },
  "pause-ended-installments": { name: "Unpaid installments", every: 24 * HOUR, often: "Every day" },
};

export interface JobRun {
  name: string;
  ran_at: string;
  ok_at: string | null;
  error: string | null;
  failing_since: string | null;
}

/** Never throws, and never holds a job up: a run that cannot be noted is still a run. */
export async function noteRun(name: string, ms: number, error: string | null): Promise<void> {
  if (!JOBS[name]) return;
  try {
    const db = untypedAdmin();
    const now = new Date().toISOString();
    if (error === null) {
      await db
        .from("job_runs")
        .upsert(
          { name, ran_at: now, ok_at: now, ms, error: null, failing_since: null },
          { onConflict: "name" }
        );
      return;
    }
    const { data } = await db
      .from("job_runs")
      .select("failing_since")
      .eq("name", name)
      .maybeSingle();
    const since = (data as { failing_since: string | null } | null)?.failing_since ?? now;
    await db
      .from("job_runs")
      .upsert(
        { name, ran_at: now, ms, error: error.slice(0, 500), failing_since: since },
        { onConflict: "name" }
      );
  } catch {
    // nothing here may fail the job, and the job's own errors are already reported
  }
}

export type JobState = "good" | "failed" | "late" | "waiting";
/** "late": twice its time and ten minutes more have gone by without a run. "waiting": it has not run since this
 *  record began. */
export function stateOf(name: string, run: JobRun | undefined, now: number): JobState {
  if (!run) return "waiting";
  if (now - Date.parse(run.ran_at) > 2 * JOBS[name].every + 10 * MIN) return "late";
  return run.failing_since ? "failed" : "good";
}

/** Throws when it cannot be read. */
export async function loadJobs(now = Date.now()) {
  const { data, error } = await untypedAdmin()
    .from("job_runs")
    .select("name, ran_at, ok_at, error, failing_since");
  if (error) throw new Error(`the jobs could not be read: ${error.message}`);
  const runs = new Map(((data ?? []) as JobRun[]).map((r) => [r.name, r]));
  return Object.entries(JOBS).map(([id, job]) => {
    const run = runs.get(id);
    return { id, ...job, run, state: stateOf(id, run, now) };
  });
}

/** The jobs he has to know about: since when, and what went wrong. */
export async function jobsInTrouble(now = Date.now()) {
  return (await loadJobs(now)).flatMap(({ id, name, run, state }) =>
    run && (state === "failed" || state === "late")
      ? [
          {
            id: `${id}:${state}`,
            at: state === "failed" ? run.failing_since! : run.ran_at,
            name,
            state,
            said:
              state === "late"
                ? "It has not run since then. Ask Claude to look at the scheduled jobs."
                : (run.error ?? "No reason was kept."),
          },
        ]
      : []
  );
}
