// Unit tests for /api/onboarding schemas.
//
// The route layers tier-conditional rules (Private/Elite must
// declare availability) on top of these shape checks — those
// live in the route, not the schema.

import { describe, expect, it } from "vitest";
import { onboardingPayloadSchema } from "./schemas";

describe("onboardingPayloadSchema — required fields", () => {
  const valid = {
    satTestDate: "2026-08-23",
    goalSatScore: 1450,
    hsYear: "junior" as const,
  };

  it("accepts a minimal payload", () => {
    expect(onboardingPayloadSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a malformed satTestDate (non-YYYY-MM-DD)", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, satTestDate: "08/23/2026" }).success).toBe(
      false
    );
  });

  it("rejects a goalSatScore below 400", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, goalSatScore: 399 }).success).toBe(false);
  });

  it("rejects a goalSatScore above 1600", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, goalSatScore: 1601 }).success).toBe(false);
  });

  it("rejects an unknown hsYear", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, hsYear: "graduate" }).success).toBe(false);
  });
});

describe("onboardingPayloadSchema — optional academic background", () => {
  const valid = {
    satTestDate: "2026-08-23",
    goalSatScore: 1450,
    hsYear: "junior" as const,
  };

  it("accepts recentSatMath/Reading within 200-800", () => {
    expect(
      onboardingPayloadSchema.safeParse({
        ...valid,
        recentSatMath: 700,
        recentSatReading: 650,
      }).success
    ).toBe(true);
  });

  it("rejects recentSatMath out of range", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, recentSatMath: 199 }).success).toBe(false);
    expect(onboardingPayloadSchema.safeParse({ ...valid, recentSatMath: 801 }).success).toBe(false);
  });

  it("rejects psatScore out of range", () => {
    expect(onboardingPayloadSchema.safeParse({ ...valid, psatScore: 319 }).success).toBe(false);
    expect(onboardingPayloadSchema.safeParse({ ...valid, psatScore: 1521 }).success).toBe(false);
  });

  it("accepts null for skipped optional scores", () => {
    expect(
      onboardingPayloadSchema.safeParse({
        ...valid,
        recentSatMath: null,
        recentSatReading: null,
        psatScore: null,
      }).success
    ).toBe(true);
  });
});

describe("onboardingPayloadSchema — availability fields", () => {
  const valid = {
    satTestDate: "2026-08-23",
    goalSatScore: 1450,
    hsYear: "junior" as const,
  };

  it("accepts valid availableDays/Times/timeZone", () => {
    expect(
      onboardingPayloadSchema.safeParse({
        ...valid,
        availableDays: ["monday", "tuesday"],
        availableTimes: ["morning", "afternoon"],
        timeZone: "America/New_York",
      }).success
    ).toBe(true);
  });

  it("rejects an invalid day name", () => {
    expect(
      onboardingPayloadSchema.safeParse({
        ...valid,
        availableDays: ["funday"],
      }).success
    ).toBe(false);
  });

  it("rejects an invalid time bucket", () => {
    expect(
      onboardingPayloadSchema.safeParse({
        ...valid,
        availableTimes: ["midnight"],
      }).success
    ).toBe(false);
  });
});

describe("onboardingPayloadSchema — the test and its date", () => {
  const base = { hsYear: "junior" as const };

  it("accepts SAT or PSAT with a date, without a goal score", () => {
    expect(
      onboardingPayloadSchema.safeParse({ ...base, testType: "sat", satTestDate: "2027-03-13" })
        .success
    ).toBe(true);
    expect(
      onboardingPayloadSchema.safeParse({ ...base, testType: "psat", satTestDate: "2027-10-14" })
        .success
    ).toBe(true);
  });

  it("accepts not registered yet as a null date", () => {
    expect(
      onboardingPayloadSchema.safeParse({ ...base, testType: "psat", satTestDate: null }).success
    ).toBe(true);
  });

  it("rejects an unknown test", () => {
    expect(
      onboardingPayloadSchema.safeParse({ ...base, testType: "act", satTestDate: "2027-03-13" })
        .success
    ).toBe(false);
  });
});

describe("onboardingPayloadSchema: how long an answer may be", () => {
  const base = { satTestDate: null, hsYear: "junior" as const };
  const ok = (over: Record<string, unknown>) =>
    onboardingPayloadSchema.safeParse({ ...base, ...over }).success;

  it.each([
    ["parentEmail", 254],
    ["parentPhone", 40],
    ["heardAboutKarman", 500],
    ["timeZone", 100],
  ])("%s holds %i characters at most", (field, most) => {
    expect(ok({ [field]: "a".repeat(most) })).toBe(true);
    expect(ok({ [field]: "a".repeat(most + 1) })).toBe(false);
  });

  it("takes each day and time once at most, and still takes what older pages send", () => {
    expect(ok({ availableDays: Array(8).fill("monday") })).toBe(false);
    expect(ok({ availableTimes: Array(4).fill("morning") })).toBe(false);
    expect(ok({ parentEmail: null, parentPhone: "", heardAboutKarman: "a friend" })).toBe(true);
  });
});
