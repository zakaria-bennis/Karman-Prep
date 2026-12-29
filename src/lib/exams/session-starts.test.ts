// The days an exam is not started on: a live class counts only while it is open to the student.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

vi.mock("server-only", () => ({}));
let tables: Record<string, Record<string, unknown>[]>;
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => memorySupabase(tables).client,
}));
const seat = vi.hoisted(() => vi.fn());
vi.mock("@/lib/plans/class-seat", () => ({ CLASS_BOOKING: "small_group", hasClassSeat: seat }));

import { sessionStarts } from "./store";

const at = (hour: number) => `2026-12-08T${hour}:00:00Z`;
const kinds = async () =>
  (await sessionStarts("u1", new Date("2026-12-07T00:00:00Z"), new Date("2026-12-10T00:00:00Z")))
    .map((s) => `${s.kind} ${s.at.slice(11, 13)}`)
    .sort();

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  seat.mockReset();
  const booking = (hour: number, plan_tier: string | null) => ({
    id: `b${hour}`,
    student_id: "u1",
    status: "scheduled",
    scheduled_start: at(hour),
    plan_tier,
  });
  tables = {
    users: [{ id: "u1", clerk_id: "user_made_up" }],
    cohort_members: [{ cohort_id: "c1", user_id: "u1", left_at: null }],
    sessions: [{ id: "s1", cohort_id: "c1", status: "scheduled", scheduled_start: at(10) }],
    bookings: [booking(12, "small_group"), booking(14, "premium"), booking(16, null)],
  };
});

it("counts the class and the tutor's sessions while the class is open", async () => {
  seat.mockResolvedValue(true);
  expect(await kinds()).toEqual(["class 10", "session 12", "session 14", "session 16"]);
  expect(seat).toHaveBeenCalledWith("user_made_up");
});

it("counts only the tutor's sessions when the class is not open", async () => {
  seat.mockResolvedValue(false);
  expect(await kinds()).toEqual(["session 14", "session 16"]);
});

it("counts the class when that cannot be read", async () => {
  seat.mockRejectedValue(new Error("down"));
  expect(await kinds()).toHaveLength(4);
});
