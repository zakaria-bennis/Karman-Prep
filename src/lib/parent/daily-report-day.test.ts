// The day report counts a day by the student's own midnight, as their calendar does, wherever the parent is
// (2027-01-01: one evening's work showed as 3 minutes on the calendar and 22 in the report).
import { beforeEach, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({ parentZone: "UTC", answers: [] as unknown[] }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/plans", () => ({ getPlan: vi.fn() }));
vi.mock("@/lib/school/homework", () => ({ listSchoolHomeworkForStudent: async () => [] }));
vi.mock("@/lib/student/skill-levels-server", () => ({
  loadSkillAnswers: async () => t.answers,
  loadRunAnswers: async () => [],
}));
vi.mock("./day-answers", () => ({ dayAnswers: async () => [] }));
vi.mock("@/lib/student/own-day", () => ({ dayZoneOf: async () => "America/Chicago" }));
vi.mock("@/lib/school/db", () => ({
  untypedAdmin: () => ({
    from: (table: string) => {
      const query = {
        ...{ select: () => query, eq: () => query, neq: () => query, order: () => query },
        ...{ gte: () => query, lt: () => query, lte: () => query, limit: () => query },
        maybeSingle: async () => ({
          data: table === "users" ? { time_zone: t.parentZone } : null,
          error: null,
        }),
        then: (done: (v: unknown) => unknown) => done({ data: [], error: null }),
      };
      return query;
    },
  }),
}));
import { loadDailyReport } from "./daily-report";
import type { Child } from "./server";

const KID = { id: "k", clerkId: "c_k" } as Child;
const answer = (at: string) => ({ skillId: "m-circles", correct: true, at, seconds: 60 });
beforeEach(() => {
  // 9 in the evening on December 30 in Chicago, already December 31 in London; and one the evening before
  t.answers = [answer("2026-12-31T03:00:00Z"), answer("2026-12-30T03:00:00Z")];
});

it("opens the same evening from any parent's time zone", async () => {
  const now = new Date("2027-01-01T18:00:00Z");
  for (const zone of ["UTC", "Asia/Tokyo", "America/Chicago", "Pacific/Honolulu"]) {
    t.parentZone = zone;
    const { report } = await loadDailyReport("p", KID, "2026-12-30", now);
    expect([zone, report.answered]).toEqual([zone, 1]);
  }
});

it("the daily email, which names no day, is about the parent's today, counted the same way", async () => {
  // 8 in the evening on December 30 in Honolulu: past midnight for the student
  t.parentZone = "Pacific/Honolulu";
  const { report } = await loadDailyReport("p", KID, undefined, new Date("2026-12-31T06:00:00Z"));
  expect(report).toMatchObject({ day: "2026-12-30", answered: 1 });
});
