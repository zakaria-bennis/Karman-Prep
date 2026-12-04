// The challenge's answer through its real action against an in-memory database (data audit,
// 2026-12-04): an answer the database did not keep must not hand back the correct answer, or the
// question, still open, could be answered again knowing it. Synthetic students and invented ids only.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const t = vi.hoisted(() => ({
  who: "synthetic_a" as string | null,
  tables: {} as Record<string, Record<string, unknown>[]>,
  failWrite: false,
  // the database down: the write fails and every read after it fails too
  down: false,
  readsDown: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return { createAdminClient: () => mem(t.tables).client };
});
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: t.who }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => "student" }));
// grading is daily-challenge/server.ts's own test; here an "A" is right
vi.mock("@/lib/daily-challenge/server", () => ({
  reviewDailyAnswer: async (_s: string, _d: string, _q: string, answer: string) => ({
    review: { isCorrect: answer === "A", correct_answer: "A", studentAnswer: answer, points: 0 },
    difficulty: 6,
    skillId: null,
  }),
  loadDailySlot: vi.fn(),
}));
// the write itself, made to fail when asked (a dropped connection, a database error)
vi.mock("@/lib/daily-ten/challenge", async (real) => {
  const mod = await real<typeof import("@/lib/daily-ten/challenge")>();
  return {
    ...mod,
    recordChallengeAnswer: (input: Parameters<typeof mod.recordChallengeAnswer>[0]) => {
      if (t.down) t.readsDown = true;
      return t.failWrite || t.down ? Promise.resolve(false) : mod.recordChallengeAnswer(input);
    },
    // as the real read answers when the database cannot be read: nothing
    challengeAnswersOf: (clerkId: string, day: string) =>
      t.readsDown ? Promise.resolve([]) : mod.challengeAnswersOf(clerkId, day),
  };
});

// the subjects-left read answers [] on a failed read, which once read as "the day is finished"
vi.mock("@/lib/assembler/plan-gate", async (real) => {
  const mod = await real<typeof import("@/lib/assembler/plan-gate")>();
  return {
    ...mod,
    challengeSubjectsLeft: (clerkId: string, day: string) =>
      t.readsDown ? Promise.resolve([]) : mod.challengeSubjectsLeft(clerkId, day),
  };
});

import { actionAnswerChallenge } from "./play-actions";

const DAY = new Date().toISOString().slice(0, 10);
const QID = "00000000-0000-4000-8000-000000000001";
const answer = (subject: "math" | "reading", a = "B") =>
  actionAnswerChallenge({ subject, day: DAY, questionId: QID, answer: a });
const kept = () => (t.tables.daily_challenge_answers ?? []) as { subject: string }[];

beforeEach(() => {
  t.tables = memorySupabase({}).tables;
  t.who = "synthetic_a";
  t.failWrite = false;
  t.down = false;
  t.readsDown = false;
});

describe("a challenge answer the database did not keep", () => {
  it("gives an error, not the correct answer, and leaves the question open", async () => {
    t.failWrite = true;
    const r = await answer("math");
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain("correct_answer");
    expect(kept()).toEqual([]);
    // the retry, once the database is back, is kept and reviewed
    t.failWrite = false;
    const again = await answer("math");
    expect(again.ok).toBe(true);
    expect(kept().map((k) => k.subject)).toEqual(["math"]);
  });

  it("a kept answer is reviewed as before, and a second answer is refused", async () => {
    const first = await answer("reading", "A");
    expect(first).toMatchObject({ ok: true, value: { review: { isCorrect: true } } });
    const second = await answer("reading", "A");
    expect(second.ok).toBe(false);
    expect(kept()).toHaveLength(1);
  });

  it("the database down (the write and the read after it both fail): an error, no key, no coins", async () => {
    // the other subject is already answered, so this answer would finish the day
    await answer("reading", "A");
    t.down = true;
    const r = await answer("math", "A");
    expect(r.ok).toBe(false);
    expect(JSON.stringify(r)).not.toContain("correct_answer");
    expect(t.tables.student_coin_awards ?? []).toEqual([]);
  });
});
