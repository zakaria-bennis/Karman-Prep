import { expect, it } from "vitest";
import { purchaseAccessEndsAt } from "@/lib/plans/purchase-access";
import { planStateLine, type PlanState } from "./settings-rules";

const held = (over: Partial<PlanState>): PlanState => ({
  planId: "private-10",
  source: "purchase",
  endsAt: null,
  status: null,
  hasBilling: false,
  renewing: false,
  testing: false,
  ...over,
});

it("a purchase is open until the SAT day itself, the day My SAT names, in every US time zone", () => {
  const endsAt = purchaseAccessEndsAt("2027-05-01");
  for (const zone of ["America/New_York", "America/Chicago", "Pacific/Honolulu"])
    expect(planStateLine(held({ endsAt }), zone)).toBe("Open until May 1, 2027");
  expect(planStateLine(held({}))).toBeNull();
});

it("a plan Karman gave still names its own last day", () => {
  const endsAt = "2027-05-01T23:59:59.000Z";
  expect(planStateLine(held({ source: "admin", endsAt }), "America/Chicago")).toBe(
    "Ends May 1, 2027"
  );
});

it("the free month after a Cohort paid in full says it is free, and its last day", () => {
  const endsAt = purchaseAccessEndsAt("2027-06-01");
  expect(planStateLine(held({ planId: "pro", endsAt }), "America/Chicago")).toBe(
    "Free until June 1, 2027"
  );
});
