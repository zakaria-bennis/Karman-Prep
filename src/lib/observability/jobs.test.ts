// The record of the scheduled jobs (jobs.ts), as the cron wrapper writes it (cron.ts) and Admin reads it.
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ tables: {} as Record<string, Record<string, unknown>[]> }));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({
  setTag: vi.fn(),
  addBreadcrumb: vi.fn(),
  captureMessage: vi.fn(),
  captureException: vi.fn(),
}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});

import { withCronInstrumentation } from "./cron";
import { JOBS, jobsInTrouble, stateOf } from "./jobs";

const run = (name: string, handler: () => Promise<Response>) =>
  withCronInstrumentation(name, handler)(new Request("https://k.test"));
const row = () => t.tables.job_runs!.find((r) => r.name === "trial-reminders");
beforeEach(() => {
  t.tables = { job_runs: [] };
});

it("keeps since when a job fails, and forgets it once it goes well", async () => {
  const broke = async () => {
    throw new Error("Synthetic");
  };
  expect((await run("trial-reminders", broke)).status).toBe(200);
  const since = row()!.failing_since;
  expect(row()).toMatchObject({ error: "Synthetic", failing_since: expect.any(String) });
  await run("trial-reminders", async () => new Response("no", { status: 500 }));
  expect(row()).toMatchObject({ error: "It answered 500.", failing_since: since });
  expect(await jobsInTrouble()).toMatchObject([
    { id: "trial-reminders:failed", state: "failed", said: "It answered 500." },
  ]);
  await run("trial-reminders", async () => new Response("ok"));
  expect(row()).toMatchObject({ error: null, failing_since: null, ok_at: expect.any(String) });
  expect(await jobsInTrouble()).toEqual([]);
});

it("notes no run for a caller with no right to it", async () => {
  await run("trial-reminders", async () => new Response("no", { status: 401 }));
  expect(t.tables.job_runs).toEqual([]);
});

it("says a job stopped once it misses its time twice, and nothing of one never seen", () => {
  const now = Date.parse("2026-12-31T12:00:00Z");
  const at = (min: number) => ({
    name: "trial-reminders",
    ran_at: new Date(now - min * 60_000).toISOString(),
    ok_at: null,
    error: null,
    failing_since: null,
  });
  expect(stateOf("trial-reminders", at(90), now)).toBe("good");
  expect(stateOf("trial-reminders", at(140), now)).toBe("late");
  expect(stateOf("trial-reminders", undefined, now)).toBe("waiting");
});

it("names every job the Worker runs", async () => {
  const { readFileSync } = await import("node:fs");
  const routes = [
    ...readFileSync("scripts/build/patch-cf-worker.mjs", "utf8").matchAll(
      /"\/api\/cron\/([a-z-]+)"/g
    ),
  ].map((m) => m[1]);
  expect(Object.keys(JOBS).sort()).toEqual(routes.sort());
});
