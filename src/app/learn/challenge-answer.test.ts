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
  // the write goes through, then every read fails
  readsFailAfterWrite: false,
  // another tab answered first: its row is there, and this write keeps nothing
  raced: false,
  // the Streak saver days cannot be read (they set the multiplier)
  saverDown: false,
  // why the day's grading refuses the answer
  refused: "",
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
  reviewDailyAnswer: async (_s: string, _d: string, _q: string, answer: string) => {
    if (t.refused) throw new Error(t.refused);
    return {
      review: { isCorrect: answer === "A", correct_answer: "A", studentAnswer: answer, points: 0 },
      close: answer === "0.67",
      difficulty: 6,
      skillId: null,
    };
  },
  loadDailySlot: async () => ({ state: "empty" }),
}));
// the write itself, made to fail when asked (a dropped connection, a database error)
vi.mock("@/lib/daily-ten/challenge", async (real) => {
  const mod = await real<typeof import("@/lib/daily-ten/challenge")>();
  return {
    ...mod,
    recordChallengeAnswer: (input: Parameters<typeof mod.recordChallengeAnswer>[0]) => {
      if (t.down) t.readsDown = true;
      if (t.failWrite || t.down) return Promise.resolve(false);
      if (t.raced) return mod.recordChallengeAnswer(input).then(() => false);
      return mod.recordChallengeAnswer(input).then((ok) => {
        if (t.readsFailAfterWrite) t.readsDown = true;
        return ok;
      });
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

// every challenge answer, read for the days and the multiplier: [] when the database cannot be read
vi.mock("@/lib/play/server/coins", async (real) => {
  const mod = await real<typeof import("@/lib/play/server/coins")>();
  return {
    ...mod,
    challengeAnswerRows: (clerkId: string) =>
      t.readsDown ? Promise.resolve([]) : mod.challengeAnswerRows(clerkId),
    challengeDays: (clerkId: string) =>
      t.readsDown ? Promise.resolve([]) : mod.challengeDays(clerkId),
    savedDaysRead: (clerkId: string) =>
      t.saverDown ? Promise.resolve(null) : mod.savedDaysRead(clerkId),
  };
});

import { actionAnswerChallenge, actionChallengeToday } from "./play-actions";
import { coinBalance } from "@/lib/play/server/coins";
import {
  CHALLENGE_CLOSED,
  CHALLENGE_REPLACED,
  challengeDayKey,
} from "@/lib/daily-challenge/selection";
import { addDayKey } from "@/lib/dates/calendar-days";

// the challenge's own day (Central), not the UTC date: the two differ every evening
const DAY = challengeDayKey(new Date());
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
  t.readsFailAfterWrite = false;
  t.raced = false;
  t.saverDown = false;
  t.refused = "";
});

describe("a challenge answer that is right but too short", () => {
  it("is handed back without the key, and the day's question stays open", async () => {
    const r = await answer("math", "0.67");
    expect(r).toEqual({ ok: true, value: { close: true } });
    expect(kept()).toEqual([]);
  });
});

describe("a challenge answer the database did not keep", () => {
  it("gives an error, not the correct answer, and leaves the question open", async () => {
    t.failWrite = true;
    const r = await answer("math");
    expect(r.ok).toBe(false);
    // the generic failure message until the founder approves a line of its own
    expect(r).toMatchObject({
      error: "We could not finish that. Your saved answers are safe. Try again.",
    });
    expect(JSON.stringify(r)).not.toContain("correct_answer");
    expect(kept()).toEqual([]);
    // the retry, once the database is back, is kept and reviewed
    t.failWrite = false;
    const again = await answer("math");
    expect(again.ok).toBe(true);
    expect(kept().map((k) => k.subject)).toEqual(["math"]);
  });

  it("a kept answer sent again, its reply lost, shows the answer that was kept", async () => {
    const first = await answer("reading", "A");
    expect(first).toMatchObject({ ok: true, value: { review: { isCorrect: true } } });
    const second = await answer("reading", "B");
    expect(second).toEqual(first);
    expect(kept()).toHaveLength(1);
  });

  it("the day's last answer sent again gives the same ending, and is paid once", async () => {
    await answer("reading", "A");
    const first = await answer("math", "A");
    expect(first).toMatchObject({ ok: true, value: { done: { coins: {} } } });
    expect(await answer("math", "A")).toEqual(first);
    expect(t.tables.student_coin_awards).toHaveLength(1);
  });

  it("another question of the same subject is still refused", async () => {
    await answer("reading", "A");
    const other = await actionAnswerChallenge({
      subject: "reading",
      day: DAY,
      questionId: "00000000-0000-4000-8000-000000000002",
      answer: "A",
    });
    expect(other).toEqual({ ok: false, error: "You already answered this one today." });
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

  it("kept, but the read after it failed: reviewed, no coins yet; the challenge banks the day when it opens", async () => {
    await answer("reading", "A");
    t.readsFailAfterWrite = true;
    const r = await answer("math", "A");
    expect(r).toMatchObject({ ok: true, value: { review: { isCorrect: true }, done: null } });
    expect(t.tables.student_coin_awards ?? []).toEqual([]);
    // the database back: opening the challenge banks the finished day, once
    t.readsDown = false;
    t.readsFailAfterWrite = false;
    expect((await actionChallengeToday()).ok).toBe(true);
    expect((await actionChallengeToday()).ok).toBe(true);
    const awards = (t.tables.student_coin_awards ?? []) as { source: string; coins: number }[];
    expect(awards).toHaveLength(1);
    expect(awards[0]).toMatchObject({ source: "challenge" });
    expect(awards[0].coins).toBeGreaterThan(0);
  });

  it("another tab answered first: its answer stands and this one is reviewed, not refused", async () => {
    t.raced = true;
    const r = await answer("math", "A");
    expect(r).toMatchObject({ ok: true, value: { review: { isCorrect: true }, done: null } });
    expect(kept().map((k) => k.subject)).toEqual(["math"]);
  });

  it("the saver days unread: nothing banked, the key unused; the next open banks the day", async () => {
    await answer("reading", "A");
    t.saverDown = true;
    const r = await answer("math", "A");
    expect(r).toMatchObject({ ok: true, value: { review: { isCorrect: true }, done: null } });
    // an open while they still cannot be read banks nothing either
    expect((await actionChallengeToday()).ok).toBe(true);
    expect(t.tables.student_coin_awards ?? []).toEqual([]);
    t.saverDown = false;
    expect((await actionChallengeToday()).ok).toBe(true);
    const awards = (t.tables.student_coin_awards ?? []) as { coins: number }[];
    expect(awards).toHaveLength(1);
    expect(awards[0].coins).toBeGreaterThan(0);
  });

  it("another tab banked the day first: the count-up starts below the coins already in the wallet", async () => {
    await answer("reading", "A");
    // the other tab's award, banked a moment before this request's
    t.tables.student_coin_awards = [
      {
        award_key: `challenge:${DAY}:synthetic_a`,
        student_id: "synthetic_a",
        coins: 40,
        source: "challenge",
      },
    ];
    const r = await answer("math", "A");
    expect(r.ok).toBe(true);
    const done = (r as { value: { done: { coins: { total: number; walletBefore: number } } } })
      .value.done;
    const wallet = await coinBalance("synthetic_a");
    expect(done.coins.walletBefore).toBe(Math.max(0, wallet - done.coins.total));
    // the one award stands; nothing was banked twice
    expect(t.tables.student_coin_awards).toHaveLength(1);
  });
});

describe("a Challenge still on screen past midnight", () => {
  const EVE = addDayKey(DAY, -1);
  const late = (subject: "math" | "reading") =>
    actionAnswerChallenge({ subject, day: EVE, questionId: QID, answer: "A" });

  it("finishes its own day and is paid once; today's stays open, and is paid as its own", async () => {
    await late("reading");
    const second = await late("math");
    expect(second).toMatchObject({ ok: true, value: { review: { isCorrect: true } } });
    expect(await late("math")).toEqual(second);
    const paid = () =>
      ((t.tables.student_coin_awards ?? []) as { award_key: string }[]).map((a) => a.award_key);
    expect(paid()).toEqual([`challenge:${EVE}:synthetic_a`]);
    expect((await actionChallengeToday()) as object).toMatchObject({
      ok: true,
      value: { day: DAY, open: ["math", "reading"] },
    });
    await answer("reading", "A");
    await answer("math", "A");
    expect(paid()).toEqual([`challenge:${EVE}:synthetic_a`, `challenge:${DAY}:synthetic_a`]);
  });

  it("says plainly that it has closed, or that its question is gone, and keeps nothing", async () => {
    for (const [why, words] of [
      [CHALLENGE_CLOSED, "This Challenge has closed. A new one is ready."],
      [CHALLENGE_REPLACED, "This question was just replaced. A new one is ready."],
    ]) {
      t.refused = why;
      expect(await late("math")).toEqual({ ok: false, error: words });
    }
    expect(kept()).toEqual([]);
  });
});
