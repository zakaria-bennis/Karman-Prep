// Unit tests for /api/cohorts schemas.

import { describe, expect, it } from "vitest";
import { provisionCohortBodySchema } from "./schemas";

const ID = "33333333-3333-4333-8333-333333333333";

describe("provisionCohortBodySchema", () => {
  it("accepts a non-empty cohortId", () => {
    expect(provisionCohortBodySchema.safeParse({ cohortId: ID }).success).toBe(true);
  });

  it("rejects empty cohortId", () => {
    expect(provisionCohortBodySchema.safeParse({ cohortId: "" }).success).toBe(false);
  });

  it("rejects missing cohortId", () => {
    expect(provisionCohortBodySchema.safeParse({}).success).toBe(false);
  });

  it("rejects a numeric cohortId", () => {
    expect(provisionCohortBodySchema.safeParse({ cohortId: 42 }).success).toBe(false);
  });
});
