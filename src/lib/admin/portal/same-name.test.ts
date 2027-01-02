// Two people of one name are told apart wherever the admin picks or decides on one. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
const m = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
import { calledIn, ofReport } from "./apart";
import { loadGuaranteed } from "./claims";
import { loadClass } from "./classes";
import { logAbout } from "./act-log";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const CLASS = id(9);
const person = (n: number, first_name: string) => ({
  id: id(n),
  clerk_id: `c${n}`,
  role: "student",
  first_name,
  last_name: "Chen",
  email: `${first_name}${n}@example.com`.toLowerCase(),
});
const SAID = ["Liam Chen, liam1@example.com", "Liam Chen, liam2@example.com", "Ava Chen"];

beforeEach(() => {
  const users = [person(1, "Liam"), person(2, "Liam"), person(3, "Ava")];
  const none = [
    "sessions",
    "cohort_homework",
    "exam_sittings",
    "guarantee_starts",
    "score_reports",
  ];
  m.client = memorySupabase({
    admin_activity: [],
    ...Object.fromEntries(none.map((t) => [t, []])),
    users,
    cohorts: [{ id: CLASS, name: "Cohort", status: "forming", created_at: "2026-12-01T00:00:00Z" }],
    cohort_members: users.map((u) => ({
      cohort_id: CLASS,
      user_id: u.id,
      left_at: null,
      joined_at: "2026-12-01T00:00:00Z",
    })),
    plan_grants: users.map((u, i) => ({
      id: `g${i}`,
      user_id: u.clerk_id,
      plan_id: "cohort",
      revoked_at: null,
      source: "admin",
      starts_at: "2026-12-01T00:00:00Z",
    })),
  } as never).client;
});

it("in a class, and in the list of guaranteed students", async () => {
  expect((await loadClass(CLASS))?.members.map((s) => s.name)).toEqual(SAID);
  expect((await loadGuaranteed()).map((s) => s.name)).toEqual(SAID);
});

it("in a list of rows, where one person may have two", () => {
  const row = (studentClerkId: string | null, studentName: string | null) => ({
    studentClerkId,
    studentName,
    studentEmail: studentClerkId && `${studentClerkId}@example.com`,
    readName: "On the report",
  });
  const rows = [row("a", "Liam"), row("a", "Liam"), row("b", "Ava"), row(null, null)];
  expect(rows.map(calledIn(rows, ofReport))).toEqual(["Liam", "Liam", "Ava", "On the report"]);
  rows.push(row("c", "Liam"));
  expect(rows.map(calledIn(rows, ofReport))[0]).toBe("Liam, a@example.com");
});

it("names one of two people of one name by the email in the admin's log, and nobody else", async () => {
  for (const n of [1, 3]) await logAbout({ userId: id(8) }, "retake given", id(n), (who) => who);
  const db = m.client as { from: (t: string) => { select: (c: string) => unknown } };
  const { data } = (await db.from("admin_activity").select("words")) as {
    data: { words: string }[];
  };
  expect(data.map((l) => l.words)).toEqual([SAID[0], SAID[2]]);
});
