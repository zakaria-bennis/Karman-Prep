import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ row: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/student/account", () => ({ accountRow: m.row }));
vi.mock("@/lib/student/context", () => ({ loadStudentContext: vi.fn() }));

import { loadTold } from "./load-user";

beforeEach(() => {
  m.row.mockReset();
});

it("the level check's result knows the goal, the SAT date and the study days on any device", async () => {
  m.row.mockResolvedValue({
    goal_sat_score: 1450,
    sat_test_date: "2027-06-05",
    student_settings: { prefs: { studyPlan: { hours: 8, days: [1, 3, 5] } } },
  });
  expect(await loadTold("s1")).toEqual({
    goal: 1450,
    satDate: "2027-06-05",
    hours: 8,
    days: [1, 3, 5],
    classes: null,
  });
});

it("a failed read leaves it to what the browser was told", async () => {
  m.row.mockRejectedValue(new Error("down"));
  expect(await loadTold("s1")).toBeUndefined();
});
