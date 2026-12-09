import { describe, expect, it } from "vitest";
import { placementPending } from "./placement-pending";

describe("MEDIUM 2: the waiting state", () => {
  it("shows for a Cohort student with no class yet, with no failure recorded", () => {
    expect(placementPending({ planId: "cohort", placementFailureAt: null, hasTutor: false })).toBe(
      true
    );
  });
  it("clears once they are in a class (a class counts as having a tutor)", () => {
    expect(placementPending({ planId: "cohort", placementFailureAt: null, hasTutor: true })).toBe(
      false
    );
  });
  it("still shows when onboarding could not match a Private student with a tutor", () => {
    expect(
      placementPending({ planId: "private-10", placementFailureAt: "2026-12-01", hasTutor: false })
    ).toBe(true);
    expect(placementPending({ planId: "pro", placementFailureAt: null, hasTutor: false })).toBe(
      false
    );
  });
  it("366 M2: not for staff who switched to Cohort with the testing switch", () => {
    expect(
      placementPending({
        planId: "cohort",
        fromTester: true,
        placementFailureAt: null,
        hasTutor: false,
      })
    ).toBe(false);
  });
});
