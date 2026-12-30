import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: vi.fn() }));
vi.mock("@/lib/admin/money/load", () => ({ loadRevenueOrNull: vi.fn() }));
import type { RawSub } from "@/lib/admin/money/ledger";
import { moneyWeek, weekBounds } from "./week";

const now = Date.parse("2026-12-30T18:00:00Z");
const { from, to } = weekBounds(0, now);
const sub = (over: Partial<RawSub>): RawSub => ({
  userId: "u",
  planId: "pro",
  term: "month",
  status: "active",
  createdAt: "2026-12-25T18:00:00Z",
  canceledAt: null,
  trialEnd: "2026-12-28T18:00:00Z",
  ...over,
});

describe("the week", () => {
  it("is seven US Central days, today the last, and the one before it touches it", () => {
    expect(new Date(from).toISOString()).toBe("2026-12-24T06:00:00.000Z");
    expect(new Date(to).toISOString()).toBe("2026-12-31T06:00:00.000Z");
    expect(weekBounds(1, now).to).toBe(from);
  });

  it("counts a trial as paid only once it ended in a plan", () => {
    const m = moneyWeek(
      {
        subs: [
          sub({ userId: "paid" }),
          sub({ userId: "gone", status: "canceled", canceledAt: "2026-12-28T18:00:05Z" }),
          sub({
            userId: "still",
            status: "trialing",
            createdAt: "2026-12-29T18:00:00Z",
            trialEnd: "2027-01-01T18:00:00Z",
          }),
        ],
        purchases: [],
        refunds: [],
      },
      from,
      to,
      now
    );
    expect(m).toMatchObject({ trialsStarted: 3, trialsEnded: 2, trialsPaid: 1, customers: 1 });
    expect(m.canceled).toBe(0);
    expect(m.moneyIn).toBeGreaterThan(0);
  });
});
