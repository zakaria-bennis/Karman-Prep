import { describe, expect, it } from "vitest";
import { subscriptionCharges } from "./ledger";
import { addParts, madeOf, partsOf } from "./made-of";

const none = { sales: 0, renewals: 0, installments: 0, refunds: 0 };

describe("what a sum of money is made of", () => {
  it("says there was no new sale when the money is a renewal", () => {
    expect(madeOf(partsOf([{ kind: "renewal" }], 0))).toBe("0 new sales, 1 renewal");
  });

  it("names each part there is, and nothing on a day without money", () => {
    expect(
      madeOf(
        partsOf(
          [{ kind: "one_time" }, { kind: "deposit" }, { kind: "installment" }, { kind: "first" }],
          1
        )
      )
    ).toBe("3 new sales, 1 installment, 1 refund");
    expect(madeOf(none)).toBeNull();
  });

  it("adds days up", () => {
    expect(
      madeOf(
        addParts([
          { ...none, sales: 1 },
          { ...none, renewals: 2 },
        ])
      )
    ).toBe("1 new sale, 2 renewals");
  });

  it("counts a subscription's first payment as a sale and the later ones as renewals", () => {
    const paid = subscriptionCharges(
      {
        userId: "user_1",
        planId: "pro",
        term: "month",
        status: "active",
        createdAt: "2026-09-10T12:00:00Z",
        canceledAt: null,
        trialEnd: null,
        name: null,
        email: null,
      },
      Date.parse("2026-11-20T12:00:00Z")
    );
    expect(paid.map((c) => c.kind)).toEqual(["first", "renewal", "renewal"]);
  });
});
