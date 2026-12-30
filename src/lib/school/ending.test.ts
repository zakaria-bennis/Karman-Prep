import { describe, expect, it } from "vitest";
import { endingToSay, lastSchoolDay } from "./ending";

const free = (free_until: string) => ({ free_until, billing_status: "free_year" });

describe("a school's time ending, as its student hears it", () => {
  it("is the last day of the last school, and nothing while one renews", () => {
    expect(lastSchoolDay([])).toBeNull();
    expect(lastSchoolDay([free("2027-08-01"), free("2027-08-31")])).toBe("2027-08-31");
    expect(
      lastSchoolDay([free("2027-08-01"), { free_until: "2027-08-31", billing_status: "active" }])
    ).toBeNull();
    expect(lastSchoolDay([{ free_until: "2027-08-31", billing_status: "canceled" }])).toBe(
      "2027-08-31"
    );
  });

  it("is said from 30 days ahead, and again in the last week once put away", () => {
    const say = (today: string, seen?: unknown) => endingToSay("2027-08-31", today, seen)?.key;
    expect(say("2027-07-31")).toBeUndefined();
    expect(say("2027-08-01")).toBe("2027-08-31:month");
    expect(say("2027-08-10", "2027-08-31:month")).toBeUndefined();
    expect(say("2027-08-24", "2027-08-31:month")).toBe("2027-08-31:week");
    expect(say("2027-08-31", "2027-08-31:week")).toBeUndefined();
    expect(say("2027-08-31")).toBe("2027-08-31:week");
    expect(say("2027-09-01")).toBeUndefined();
    // another year's word put away says nothing of this one
    expect(say("2027-08-10", "2026-08-31:month")).toBe("2027-08-31:month");
    expect(endingToSay(null, "2027-08-10", null)).toBeNull();
  });
});
