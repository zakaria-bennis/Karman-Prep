// What exams teach reads every answer there is: once a day for each exam, however many finish. Invented exams.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  db: null as unknown as { client: unknown },
  work: [] as Promise<unknown>[],
  form: vi.fn(async () => undefined),
  pace: vi.fn(async () => undefined),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: (go: () => Promise<unknown>) => void t.work.push(go()) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => t.db.client }));
vi.mock("./calibration", () => ({ recalibrateForm: t.form, learnPaceNorms: t.pace }));

import { LEARN_EVERY_MS, learnLater } from "./learn-later";

const finish = async (form: number, people = 1) => {
  for (let n = 0; n < people; n++) learnLater(form, true);
  await Promise.all(t.work);
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.clearAllMocks();
  t.work = [];
  t.db = memorySupabase({ job_runs: [] });
});
afterEach(() => void vi.useRealTimers());

it("a school that finishes together is learned from once, and each exam by itself", async () => {
  await finish(3, 50);
  await finish(3);
  expect(t.form.mock.calls).toEqual([[3]]);
  await finish(4);
  expect(t.form.mock.calls).toEqual([[3], [4]]);
  expect(t.pace).toHaveBeenCalledTimes(1);
});

it("learns again a day later, and not before", async () => {
  await finish(3);
  vi.setSystemTime(Date.now() + LEARN_EVERY_MS - 60_000);
  await finish(3, 5);
  expect(t.form).toHaveBeenCalledTimes(1);
  vi.setSystemTime(Date.now() + 120_000);
  await finish(3, 5);
  expect(t.form).toHaveBeenCalledTimes(2);
  expect(t.pace).toHaveBeenCalledTimes(2);
});

it("learns nothing when it cannot be told whose turn it is, or the exam had ended before", async () => {
  learnLater(3, false);
  await finish(4, 0);
  const down: unknown = new Proxy(
    {},
    {
      get: (_, k) =>
        k === "then" ? (done: (v: unknown) => void) => done({ error: {} }) : () => down,
    }
  );
  t.db = { client: { from: () => down } };
  await finish(3, 3);
  expect(t.form).not.toHaveBeenCalled();
  expect(t.pace).not.toHaveBeenCalled();
});
