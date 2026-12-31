// A lesson or a pack finished on Today's list is marked on the list of the student's own day.
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import type { PlanTask } from "./engine";

vi.mock("server-only", () => ({}));
import { finishAhead, finishPlanTask } from "./finish";

const lesson = (day: string) =>
  ({ id: `lesson:m-circles:${day}`, type: "lesson", skillId: "m-circles", since: day }) as PlanTask;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // half past midnight in Central on the 31st: half past ten on the 30th in Los Angeles
  vi.setSystemTime(new Date("2026-12-31T06:30:00Z"));
});
afterEach(() => vi.useRealTimers());

const plan = () =>
  memorySupabase({
    study_plan_days: [{ user_id: "u", day: "2026-12-30", tasks: [lesson("2026-12-30")] }],
  });
const kept = (db: ReturnType<typeof plan>) =>
  (db.tables.study_plan_days[0] as unknown as { tasks: PlanTask[] }).tasks;

it("before their midnight it is today's list still", async () => {
  const db = plan();
  const client = db.client as unknown as SupabaseClient;
  expect(await finishPlanTask(client, "u", () => true, "America/Los_Angeles")).toBe(true);
  expect(kept(db)[0]).toMatchObject({ done: true });
  expect(kept(db)[0]).not.toHaveProperty("doneOn");
  const ahead = { type: "set", skillId: "m-percentages" } as const;
  expect(await finishAhead(client, "u", ahead, "America/Los_Angeles")).toBe(true);
  expect(kept(db).at(-1)?.since).toBe("2026-12-30");
});

it("past it, the last list is marked with the day it was finished", async () => {
  const db = plan();
  const client = db.client as unknown as SupabaseClient;
  expect(await finishPlanTask(client, "u", () => true, "America/Chicago")).toBe(true);
  expect(kept(db)[0]).toMatchObject({ done: true, doneOn: "2026-12-31" });
});
