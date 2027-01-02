// Chat with full classes: more people than one read can name, and more rows than one read gives back.
// Made-up ids.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase, type MemoryOptions } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.client }));
vi.mock("@/lib/plans/class-seat", () => ({
  refundedSeats: async () => new Map([["clerk-7", Date.parse("2027-01-02T00:00:00Z")]]),
}));

import { pairOf, reactionsFor, reviewedBy } from "./extras";
import { closedAmong } from "./refunded";
import { listPaused } from "./standing";

const STUDENTS = Array.from({ length: 300 }, (_, i) => i);
const ids = STUDENTS.map((i) => `student-${i}`);
const db = (more: Record<string, Record<string, unknown>[]> = {}, options: MemoryOptions = {}) => {
  h.client = memorySupabase(
    {
      users: [
        { id: "tutor", clerk_id: "clerk-tutor", role: "tutor" },
        ...STUDENTS.map((i) => ({
          id: `student-${i}`,
          clerk_id: `clerk-${i}`,
          first_name: `S${i}`,
          last_name: null,
          email: null,
          role: "student",
        })),
      ],
      cohorts: [{ id: "class", tutor_user_id: "tutor" }],
      cohort_members: STUDENTS.map((i) => ({
        user_id: `student-${i}`,
        cohort_id: "class",
        left_at: null,
        joined_at: "2027-01-01T00:00:00Z",
      })),
      tutor_assignments: [],
      ...more,
    },
    { maxIds: 200, ...options }
  ).client;
};
beforeEach(() => db());

describe("a tutor with 300 students", () => {
  it("still has their list of chats, without the one a refund closed", async () => {
    const { closed, unread } = await closedAmong("tutor", ids);
    expect([...closed.keys()]).toEqual(["student-7"]);
    expect(unread.size).toBe(0);
  });

  it("reviews every one of them, and nobody else's student", async () => {
    const got = await reviewedBy({ id: "tutor", role: "tutor" }, [...ids, "stranger"]);
    expect(got.size).toBe(300);
    expect((await reviewedBy({ id: "other", role: "tutor" }, ids)).size).toBe(0);
  });
});

it("more than a thousand reactions are all counted", async () => {
  const messages = Array.from({ length: 10 }, (_, m) => `m${m}`);
  db({
    chat_reactions: messages.flatMap((message_id) =>
      ids.map((user_id) => ({ message_kind: "channel", message_id, user_id, reaction: "up" }))
    ),
  });
  const got = await reactionsFor("channel", messages, "student-299");
  expect(messages.map((m) => got.get(m))).toEqual(
    messages.map(() => ({ mine: "up", counts: { up: 299 } }))
  );
});

it("everyone paused is listed, however many", async () => {
  db({
    chat_standing: ids.map((user_id) => ({
      user_id,
      integrity_strikes: 2,
      paused_at: "2027-01-03T00:00:00Z",
      paused_reason: "integrity",
    })),
  });
  expect(await listPaused()).toHaveLength(300);
});

it("a tutor who could not be read is never called a stranger", async () => {
  db({}, { fails: (table) => table === "cohort_members" });
  await expect(pairOf("student-1", "tutor", null)).rejects.toBeTruthy();
});
