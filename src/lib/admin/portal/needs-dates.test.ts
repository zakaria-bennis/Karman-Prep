import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { schoolTimeToSay } from "./needs-dates";

describe("a school's time on Today", () => {
  const say = (free_until: string, billing_status = "free_year") =>
    schoolTimeToSay({ free_until, billing_status }, "2026-12-30");

  it("says nothing until a month before the end, and then until it is renewed", () => {
    expect(say("2027-01-30")).toBeNull();
    expect(say("2027-01-29")).toMatchObject({ state: "soon", late: false });
    expect(say("2027-01-06")).toMatchObject({ state: "soon", late: true });
    expect(say("2026-12-30")).toMatchObject({ state: "soon", late: true });
    for (const renews of ["renewal_set", "active"]) expect(say("2027-01-06", renews)).toBeNull();
  });
  it("says it is over, also for one that canceled", () => {
    expect(say("2026-12-29")).toMatchObject({ state: "over", late: true });
    expect(say("2026-12-01", "canceled")).toMatchObject({ state: "over" });
  });
  it("says a renewal payment failed, whatever the date", () => {
    expect(say("2027-08-01", "past_due")).toMatchObject({ state: "failed", late: true });
  });
});
