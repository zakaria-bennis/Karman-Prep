import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { COHORT_CAP, LARGEST_CLASS, tierLabel, tierLabelOf, type SchedulingTier } from "./tiers";

const TIERS: SchedulingTier[] = ["small_group", "private", "elite"];

describe("tierLabel", () => {
  it("shows the plan ladder's names, never a retired plan", () => {
    expect(tierLabel("small_group")).toBe("Cohort");
    expect(tierLabel("private")).toBe("Private tutoring");
    expect(tierLabel("elite")).toBe("Private tutoring");
    for (const tier of TIERS) {
      expect(tierLabel(tier)).not.toMatch(/Seminar|Small Group|Elite/);
    }
  });

  it("maps codes read as strings and leaves anything else alone", () => {
    expect(tierLabelOf("small_group")).toBe("Cohort");
    expect(tierLabelOf("pro")).toBe("pro");
    // the retired seminar code is no longer a tier
    expect(tierLabelOf("group")).toBe("group");
    expect(tierLabelOf("constructor")).toBe("constructor");
  });
});

describe("COHORT_CAP", () => {
  it("seats a cohort at the offer's paid seats, six, as the database constraint does", () => {
    expect(COHORT_CAP).toBe(MARCH_PROGRAM.paidSeats);
    expect(COHORT_CAP).toBe(6);
  });
});

it("LARGEST_CLASS is the most the database lets a class hold", () => {
  const dir = path.resolve(__dirname, "../../../supabase/migrations");
  const last = readdirSync(dir)
    .sort()
    .map((f) => readFileSync(path.join(dir, f), "utf8"))
    .filter((sql) => /ADD CONSTRAINT cohort_size_within_tier_cap/i.test(sql))
    .at(-1)!;
  const caps = [...last.matchAll(/^[^-\n]*max_size BETWEEN 1 AND (\d+)/gm)].map((m) =>
    Number(m[1])
  );
  expect(Math.max(...caps)).toBe(LARGEST_CLASS);
});
