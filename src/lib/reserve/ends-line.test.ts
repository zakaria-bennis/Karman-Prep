// The reserved seat's line before paying (founder, 2026-12-17): who hears it, about which plan.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  asked: [] as unknown[][],
  children: [] as { clerk_id: string; first_name: string | null }[],
  fail: false,
  /** no plan bills for the student */
  none: false,
  plan: "free",
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({
  billedPlanNames: async () => (s.none ? [] : ["Pro"]),
  endsOnPaymentLine: async (...args: unknown[]) => {
    if (s.fail) throw new Error("Synthetic read failure");
    s.asked.push(args);
    return s.none ? null : `line for ${args[0]}`;
  },
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: s.plan }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => ({ data: { id: "parent-uuid" }, error: null }),
        then: (done: (r: unknown) => unknown) =>
          done({
            data: table === "parent_student_links" ? s.children.map((c) => ({ student: c })) : [],
            error: null,
          }),
      };
      return q;
    },
  }),
}));

const { seatEndsLine, seatStudentPlan } = await import("./ends-line");

const seat = (over: Record<string, unknown> = {}) =>
  ({
    filled_by: "parent",
    student_first_name: "Ava",
    details: { buyer: "user_parent" },
    ...over,
  }) as never;

beforeEach(() => {
  s.asked = [];
  s.children = [{ clerk_id: "user_ava", first_name: "Ava" }];
  s.fail = false;
  s.none = false;
  s.plan = "free";
});

const IF_AVA =
  "If Ava already has a Pro plan, it ends when Ava opens their own link. Any time left on it isn't refunded.";

describe("a seat held with the deposit (founder, 2026-12-28)", () => {
  const deposit = { payment_option: "installments", program_id: "undecided" };
  const OPENS =
    "Everything in Pro opens two weeks before the first class. Pay in full and it opens one month before. The deposit is refunded in full if you cancel before the first class.";

  it("a student hears when it opens, and that their own plan stays on until then", async () => {
    const own = seat({ ...deposit, filled_by: "student", details: { buyer: "user_kid" } });
    expect(await seatEndsLine(own)).toBe(
      `${OPENS} Your Pro plan stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded.`
    );
    s.none = true;
    expect(await seatEndsLine(own)).toBe(OPENS);
  });

  it("a parent hears the same day, and the conditional line when no plan can be named", async () => {
    s.children = [];
    expect(await seatEndsLine(seat(deposit))).toBe(
      `${OPENS} If Ava already has a Pro plan, it stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded. All this counts once Ava opens the seat's link. Until then the plan goes on and is billed as usual.`
    );
  });
});

describe("a seat paid in full, more than a month before class (founder, 2026-12-30)", () => {
  it("says when it opens, and that a plan stays on until then", async () => {
    const full = { payment_option: "full", program_id: "undecided" };
    const own = seat({ ...full, filled_by: "student", details: { buyer: "user_kid" } });
    expect(await seatEndsLine(own)).toBe(
      "Everything in Pro opens one month before the first class. Your Pro plan stays on until the Cohort opens and ends that day. It's billed as usual until then, including when a free trial ends. The last payment before then covers only the days left. Time already paid for after that day isn't refunded."
    );
  });
});

describe("the plan the student has, after the deposit", () => {
  const own = seat({ filled_by: "student", details: { buyer: "user_kid" } });

  it("is told to a student, and to a parent about their connected student", async () => {
    expect(await seatStudentPlan(own, "user_kid")).toBe("free");
    s.plan = "pro";
    expect(await seatStudentPlan(own, "user_kid")).toBe("pro");
    expect(await seatStudentPlan(seat(), "user_parent")).toBe("pro");
  });

  it("is not guessed for a student who is not connected, nor told to anyone else", async () => {
    s.plan = "pro";
    expect(await seatStudentPlan(own, null)).toBe("unknown");
    expect(await seatStudentPlan(own, "user_other")).toBe("unknown");
    s.children = [];
    expect(await seatStudentPlan(seat(), "user_parent")).toBe("unknown");
  });
});

describe("the reserved seat's line", () => {
  it("a student reserving for themself hears about their own plan, which ends once this is paid", async () => {
    expect(await seatEndsLine(seat({ filled_by: "student", details: { buyer: "user_kid" } }))).toBe(
      "line for user_kid"
    );
    expect(s.asked).toEqual([["user_kid", "cohort"]]);
  });

  it("a parent hears about the connected student they named, ending when that student opens their link", async () => {
    expect(await seatEndsLine(seat({ student_first_name: " ava " }))).toBe("line for user_ava");
    expect(s.asked).toEqual([["user_ava", "cohort", "ava", "when ava opens their own link"]]);
  });

  it("any other parent hears the conditional line, by the typed name", async () => {
    s.children = [];
    expect(await seatEndsLine(seat())).toBe(IF_AVA);
    s.children = [
      { clerk_id: "user_ava", first_name: "Ava" },
      { clerk_id: "user_ava2", first_name: "Ava" },
    ];
    expect(await seatEndsLine(seat())).toBe(IF_AVA);
    expect(s.asked).toEqual([]);
  });

  it("never says whether the student has a plan: a connected student with none hears the same line", async () => {
    s.none = true;
    expect(await seatEndsLine(seat())).toBe(IF_AVA);
  });

  it("with no name typed, or no account behind the seat, says 'your student'", async () => {
    const plain =
      "If your student already has a Pro plan, it ends when they open their own link. Any time left on it isn't refunded.";
    expect(await seatEndsLine(seat({ student_first_name: null }))).toBe(plain);
    expect(await seatEndsLine(seat({ student_first_name: "", details: {} }))).toBe(plain);
  });

  it("a parent still hears the line when the plans cannot be read; a student hears nothing", async () => {
    s.fail = true;
    expect(await seatEndsLine(seat())).toBe(IF_AVA);
    expect(await seatEndsLine(seat({ filled_by: "student" }))).toBeNull();
  });
});
