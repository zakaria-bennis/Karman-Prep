// The account and the quizzes are what several parts of the portal are worked out from, so one dropped
// connection must not empty them all: each is tried twice. Invented student.
import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MADE_UP, memoryStudent } from "@/test/memory-student";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase({}).client,
}));
import { startStudentRows } from "./student-rows";

const now = Date.now();
/** The rows with one table's first `times` reads failing, and how often it was asked. */
function start(table: string, times: number, clerkId: string = MADE_UP.clerkId) {
  let asked = 0;
  const { client, stats } = memorySupabase(memoryStudent({ nowMs: now }), {
    fails: (t) => t === table && asked++ < times,
  });
  const rows = startStudentRows(client as unknown as SupabaseClient, clerkId, now);
  return { rows, times: () => stats.byTable[table] };
}

it.each([
  ["users", "account"],
  ["quiz_runs", "runs"],
] as const)("one failed read of %s is tried again", async (table, part) => {
  const { rows, times } = start(table, 1);
  await expect(rows[part]).resolves.toBeTruthy();
  expect(times()).toBe(2);
});

it.each([
  ["users", "account"],
  ["quiz_runs", "runs"],
] as const)("a second failure of %s is told", async (table, part) => {
  const { rows, times } = start(table, 9);
  await expect(rows[part]).rejects.toBeTruthy();
  expect(times()).toBe(2);
});

it("no such account is an answer, not a failure: it is asked once", async () => {
  const { rows, times } = start("users", 0, "user_invented_nobody");
  await expect(rows.account).rejects.toThrow("No account");
  expect(times()).toBe(1);
});
