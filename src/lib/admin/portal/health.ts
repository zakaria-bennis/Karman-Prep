// What Settings says of the emails, the webhooks and the scheduled jobs together. Pure.
import type { JobState } from "@/lib/observability/jobs";

export type Health = { tone: "good" | "bad" | "warn"; words: string };

/** How the scheduled jobs stand. One that has never run is not on track: nobody knows yet that it works. */
export function jobsHealth(jobs: readonly { state: JobState }[] | null): Health | null {
  if (!jobs) return null;
  if (jobs.some((j) => j.state === "failed" || j.state === "late"))
    return { tone: "bad", words: "Needs you" };
  const waiting = jobs.filter((j) => j.state === "waiting").length;
  if (!waiting) return { tone: "good", words: "On track" };
  return {
    tone: "warn",
    words: waiting === jobs.length ? "None has run yet" : `${waiting} not run yet`,
  };
}

/** All of it in one word. Null while something could not be read: unread is never "on track". */
export function wholeHealth(
  emailsFailed: number | null,
  hooksFailed: number | null,
  jobs: readonly { state: JobState }[] | null
): Health | null {
  const ran = jobsHealth(jobs);
  if (emailsFailed || hooksFailed || ran?.tone === "bad")
    return { tone: "bad", words: "Needs you" };
  if (emailsFailed === null || hooksFailed === null || !ran) return null;
  return ran.tone === "good" ? ran : { tone: "warn", words: "Jobs not run yet" };
}
