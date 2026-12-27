// The AI page's numbers and words, and that only an admin changes a switch or decides about an answer.
import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  admin: true,
  set: vi.fn(async () => {}),
  decide: vi.fn(async () => true),
  log: vi.fn(async () => true),
  shown: vi.fn(async (): Promise<unknown> => ({ shown: {}, map: null })),
}));
vi.mock("@/lib/admin/portal/doubt-shown", () => ({ doubtShown: m.shown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/admin-guard", () => {
  class AdminRequiredError extends Error {}
  return {
    AdminRequiredError,
    requireAdmin: async () => {
      if (!m.admin) throw new AdminRequiredError("no");
      return { clerkId: "admin", userId: "a1" };
    },
  };
});
vi.mock("@/lib/ai/switches", () => ({ setSwitch: m.set, readSwitches: vi.fn() }));
vi.mock("@/lib/question-ask/doubts", () => ({ decideDoubt: m.decide }));
vi.mock("@/lib/admin/portal/activity", () => ({ logAdmin: m.log }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: vi.fn() }));
import { costOfDays } from "@/lib/admin/portal/ai";
import { letterMap } from "@/lib/quiz/shuffle";
import { decideAnswer, switchAi } from "./actions";
import { dollars, each } from "./words";

const ID = "11111111-1111-4111-8111-111111111111";
beforeEach(() => {
  m.admin = true;
  vi.clearAllMocks();
});

describe("the switches", () => {
  it("are set to what he pressed, and written in his log", async () => {
    expect(await switchAi({ part: "tutor", who: "staff" })).toEqual({ ok: true });
    expect(m.set).toHaveBeenCalledWith("tutor", "staff", "admin");
    expect(m.log.mock.lastCall).toContain("Ask about this question: Only me");
  });
  it("refuse a part that does not exist, a try on transcripts, and anyone but an admin", async () => {
    expect(await switchAi({ part: "essay", who: "everyone" })).toMatchObject({ ok: false });
    expect(await switchAi({ part: "session", who: "staff" })).toMatchObject({ ok: false });
    m.admin = false;
    expect(await switchAi({ part: "tutor", who: "everyone" })).toMatchObject({ ok: false });
    expect(m.set).not.toHaveBeenCalled();
  });
});

describe("deciding about an answer", () => {
  it("needs what is right when Karman was wrong, and nothing when he was right", async () => {
    const wrong = { reportId: ID, karmanWas: "wrong", words: "  " };
    expect(await decideAnswer(wrong)).toEqual({ ok: false, error: "Say what is right first." });
    expect(await decideAnswer({ ...wrong, words: " It is 6. " })).toEqual({ ok: true });
    expect(m.decide).toHaveBeenLastCalledWith(
      ID,
      "wrong",
      { student: "It is 6.", tutor: "It is 6." },
      "admin"
    );
    expect(await decideAnswer({ reportId: ID, karmanWas: "right" })).toEqual({ ok: true });
    expect(m.decide).toHaveBeenLastCalledWith(ID, "right", { student: null, tutor: null }, "admin");
  });
  it("tells the student in their letters, and the tutor in the question's own", async () => {
    // the student saw the question's C as their B
    const map = letterMap(["A", "C", "B", "D"]);
    m.shown.mockResolvedValueOnce({ shown: {}, map });
    await decideAnswer({ reportId: ID, karmanWas: "wrong", words: "Choice B is right." });
    const said = { student: "Choice B is right.", tutor: "Choice C is right." };
    expect(m.decide).toHaveBeenLastCalledWith(ID, "wrong", said, "admin");
  });
  it("is not kept when the question cannot be read, since its letters would be a guess", async () => {
    m.shown.mockResolvedValueOnce(null);
    m.decide.mockClear();
    expect(await decideAnswer({ reportId: ID, karmanWas: "wrong", words: "B." })).toMatchObject({
      ok: false,
    });
    expect(m.decide).not.toHaveBeenCalled();
  });
  it("says so when it was decided already, and refuses anyone but an admin", async () => {
    m.decide.mockResolvedValueOnce(false);
    const right = { reportId: ID, karmanWas: "right" };
    expect(await decideAnswer(right)).toMatchObject({ ok: false });
    m.admin = false;
    m.decide.mockClear();
    expect(await decideAnswer(right)).toMatchObject({ ok: false });
    expect(m.decide).not.toHaveBeenCalled();
  });
});

describe("the cost", () => {
  const row = (day: string, job: string, micros: number) => ({
    day,
    job,
    calls: 2,
    failed: 1,
    micros,
  });
  it("adds each day and each part, and shows days with nothing", () => {
    const c = costOfDays(
      [row("2026-12-24", "tutor", 5), row("2026-12-24", "work", 7), row("2026-12-20", "tutor", 1)],
      "2026-12-24"
    );
    expect(c.today).toBe(12);
    expect(c.days).toHaveLength(30);
    expect(c.days[0].day).toBe("2026-11-25");
    expect(c.days.at(-1)).toEqual({ day: "2026-12-24", micros: 12 });
    expect(c.all).toEqual({ calls: 6, failed: 3, micros: 13 });
    expect(c.byJob.tutor).toEqual({ calls: 4, failed: 2, micros: 6 });
  });
  it("reads as money", () => {
    expect(dollars(1_234_500)).toBe("$1.23");
    expect(each(640_000, 98)).toBe("0.7\u00a2");
    expect(each(3_000_000, 2)).toBe("$1.50");
    expect(each(0, 0)).toBe("0.0\u00a2");
  });
});
