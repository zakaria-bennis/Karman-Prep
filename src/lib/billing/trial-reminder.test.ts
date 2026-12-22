import { describe, expect, it } from "vitest";
import { trialEndingLines, trialEndingSubject } from "@/emails/TrialEnding";
import { PRO_TRIAL } from "@/lib/marketing/offer";
import { reminderFor, type TrialRow } from "./trial-reminder";

const NOW = new Date("2026-12-23T18:00:00Z");
const row = (over: Partial<TrialRow> = {}): TrialRow => ({
  user_id: "user_1",
  stripe_subscription_id: "sub_1",
  billing_term: "quarter",
  current_period_end: "2026-12-24T17:00:00Z",
  cancel_at_period_end: false,
  ...over,
});

describe("the free trial's reminder", () => {
  it("tells a parent who pays whose trial ends, and to cancel with the button they are given", () => {
    const props = { ...reminderFor(row(), NOW, null)!, forName: "Owen" };
    expect(trialEndingSubject(props)).toBe("Owen's free trial ends December 24");
    const lines = trialEndingLines(props).join(" ");
    expect(lines).toContain(`Owen's ${PRO_TRIAL.days} free days of Pro end on December 24`);
    expect(lines).not.toContain("your plan screen");
  });

  it("goes out within a day of the first payment, with the day and the amount", () => {
    const props = reminderFor(row(), NOW, "Maya");
    expect(props).toMatchObject({ firstName: "Maya", day: "December 24", amount: "$199" });
    expect(trialEndingSubject(props!)).toBe("Your free trial ends December 24");
    expect(trialEndingLines(props!).join(" ")).toContain("first payment of $199");
  });

  it("waits while the first payment is more than a day away, and stops once it has passed", () => {
    expect(reminderFor(row({ current_period_end: "2026-12-25T06:00:00Z" }), NOW, null)).toBeNull();
    expect(reminderFor(row({ current_period_end: "2026-12-23T17:00:00Z" }), NOW, null)).toBeNull();
  });

  it("says nothing to a student who already cancelled, or about a term that is not sold", () => {
    expect(reminderFor(row({ cancel_at_period_end: true }), NOW, null)).toBeNull();
    expect(reminderFor(row({ billing_term: "decade" }), NOW, null)).toBeNull();
  });
});
