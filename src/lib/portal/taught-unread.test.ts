// A teacher's student whose teachers could not be read for a moment must not look like a student nobody
// teaches: no "Matching you with a tutor", no empty homework told as "Nothing due", no study plan built
// and kept for them, and no email about the day. Invented students (src/test/memory-student*.ts).
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { memoryStudent } from "@/test/memory-student";
import { taughtStudent } from "@/test/memory-student-taught";
import { memorySupabase } from "@/test/memory-supabase";

const state = vi.hoisted(() => ({ db: null as unknown as { client: unknown } }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({ stripe: {} }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => state.db.client }));
// the report of the day's mistakes, a part of the parent's email this file is not about
vi.mock("@/lib/parent/daily-report", async (real) => ({
  ...(await real<typeof import("@/lib/parent/daily-report")>()),
  loadDailyReport: async () => ({ report: null }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));

import { studentContextFor } from "@/lib/student/context";
import { loadDailyEmail } from "@/lib/parent/daily-email-cron";
import { studentEmailDeps } from "@/lib/student-email/cron";
import { loadPortalData, startPortalReads } from "./load";

const ME = "user_invented_busy";
const now = Date.now();
const TAUGHT = (table: string, columns: string) =>
  table === "users" && columns.includes("tutor_homework");

/** The student's own portal, with the read of who teaches them failing its first `times`. */
async function open(tables: Parameters<typeof memorySupabase>[0], times: number) {
  let failed = 0;
  const fails = (table: string, columns: string) => TAUGHT(table, columns) && failed++ < times;
  const db = memorySupabase(tables, { fails });
  state.db = db;
  const early = startPortalReads(ME, now, true);
  const ctx = (await studentContextFor(ME, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings: "none" });
  return { ctx, data, writes: db.stats.writes.map((w) => w.to) };
}
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

it("one failed read is tried again, and nothing shows", async () => {
  const { ctx, data } = await open(taughtStudent("cohort", now), 1);
  expect(ctx).toMatchObject({ hasTutor: true, hasChat: true });
  expect(ctx.taughtUnread).toBeUndefined();
  expect(data.homework?.failed).toBeFalsy();
  expect(data.homework?.work.map((w) => w.id)).toContain(
    "tutor:000000f0-0000-4000-8000-000000000020"
  );
});

it("a Cohort student's homework says it did not load, not that a tutor is being found", async () => {
  const { ctx, data } = await open(taughtStudent("cohort", now), 99);
  expect(ctx.taughtUnread).toBe(true);
  expect(data.placementPending).toBe(false);
  expect(data.homework?.failed).toBe(true);
  expect(data.unread).toContain("homework");
});

it("a school student's homework says it did not load too, and gets no study plan", async () => {
  const { data, writes } = await open(taughtStudent("school", now), 99);
  expect(data.homework?.failed).toBe(true);
  expect(data.homework?.plan).toBeUndefined();
  expect(writes.filter((w) => w.includes("study_plan"))).toEqual([]);
});

it("no study plan is kept while it is not known who teaches a student", async () => {
  // the first visit of the day, when the day's list is made and kept
  const known = await open(memoryStudent({ nowMs: now, planned: false }), 0);
  expect(known.writes.filter((w) => w.includes("study_plan"))).not.toEqual([]);
  const { data, writes } = await open(memoryStudent({ nowMs: now, planned: false }), 99);
  expect(writes.filter((w) => w.includes("study_plan"))).toEqual([]);
  // what is planned still shows, beside the word that not all of it loaded
  expect(data.homework?.failed).toBe(true);
  expect(data.homework?.plan).toBeDefined();
});

it("no study plan is kept from skill levels that could not be read", async () => {
  const db = memorySupabase(memoryStudent({ nowMs: now, planned: false }), {
    fails: (table) => table === "student_skill72_levels",
  });
  state.db = db;
  const early = startPortalReads(ME, now, true);
  const ctx = (await studentContextFor(ME, false, early.onAccount))!;
  const data = await loadPortalData(ctx, early, { sittings: "none" });
  expect(db.stats.writes.filter((w) => w.to.includes("study_plan"))).toEqual([]);
  expect(data.homework?.plan).toBeDefined();
  expect(data.homework?.failed).toBe(true);
});

it("a cohort's posts that cannot be read are told as well", async () => {
  const db = memorySupabase(taughtStudent("cohort", now), {
    fails: (table) => table === "cohort_homework",
  });
  state.db = db;
  const data = await loadPortalData((await studentContextFor(ME))!, undefined, {
    sittings: "none",
  });
  expect(data.homework?.failed).toBe(true);
});

it("neither daily email is written about such a day", async () => {
  state.db = memorySupabase(taughtStudent("cohort", now), { fails: TAUGHT });
  const student = { id: "00000000-0000-4000-8000-000000000001", clerkId: ME, firstName: "Ada" };
  await expect(
    loadDailyEmail("00000000-0000-4000-8000-0000000000aa", student as never, new Date(now))
  ).rejects.toThrow("part of the day could not be read");
  await expect(
    studentEmailDeps.read({ userId: student.id, clerkId: ME } as never, new Date(now))
  ).rejects.toThrow("who teaches this student");
});
