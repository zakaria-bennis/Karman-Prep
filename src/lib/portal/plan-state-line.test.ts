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
    expect(planStateLine(held({ endsAt }), zone)).toBe(
      "Open until May 1, 2027, and for longer while hours are left"
    );
  expect(planStateLine(held({ endsAt, planId: "cohort" }), "America/Chicago")).toBe(
    "Open until May 1, 2027"
  );
  expect(planStateLine(held({}))).toBeNull();
});

it("a plan Karman gave still names its own last day", () => {
  const endsAt = "2027-05-01T23:59:59.000Z";
  expect(planStateLine(held({ source: "admin", endsAt }), "America/Chicago")).toBe(
    "Ends May 1, 2027"
  );
});

it("says the school's own last day", () => {
  const state = held({ source: "school", endsAt: "2027-06-16T12:00:00+00:00" });
  expect(planStateLine(state)).toBe("Provided by your school until June 15, 2027");
  expect(planStateLine(held({ source: "school" }))).toBe("Provided by your school");
});

it("never says paid in the free days", () => {
  const free = held({ source: "subscription", status: "trialing", endsAt: "2027-01-04T18:00:00Z" });
  expect(planStateLine(free)).toBe("Active");
});
