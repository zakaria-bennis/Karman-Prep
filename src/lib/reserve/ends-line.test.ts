// The reserved seat's line before paying (founder, 2026-12-17): who hears it, about which plan.
import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  asked: [] as unknown[][],
  children: [] as { clerk_id: string; first_name: string | null }[],
  fail: false,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/checkout/package-rules", () => ({
  endsOnPaymentLine: async (...args: unknown[]) => {
    if (s.fail) throw new Error("Synthetic read failure");
    s.asked.push(args);
    return `line for ${args[0]}`;
  },
}));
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

const { seatEndsLine } = await import("./ends-line");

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
});

describe("the reserved seat's line", () => {
  it("a student reserving for themself hears about their own plan", async () => {
    expect(await seatEndsLine(seat({ filled_by: "student", details: { buyer: "user_kid" } }))).toBe(
      "line for user_kid"
    );
    expect(s.asked).toEqual([["user_kid", "cohort"]]);
  });

  it("a parent hears about the connected student they named, by name", async () => {
    expect(await seatEndsLine(seat({ student_first_name: " ava " }))).toBe("line for user_ava");
    expect(s.asked).toEqual([["user_ava", "cohort", "ava"]]);
  });

  it("says nothing when the student is not connected, or two share the name", async () => {
    s.children = [];
    expect(await seatEndsLine(seat())).toBeNull();
    s.children = [
      { clerk_id: "user_ava", first_name: "Ava" },
      { clerk_id: "user_ava2", first_name: "Ava" },
    ];
    expect(await seatEndsLine(seat())).toBeNull();
    expect(s.asked).toEqual([]);
  });

  it("says nothing, and never stops the payment, when the plans cannot be read", async () => {
    s.fail = true;
    expect(await seatEndsLine(seat({ filled_by: "student" }))).toBeNull();
    expect(await seatEndsLine(seat({ details: {} }))).toBeNull();
  });
});
