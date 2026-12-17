import { describe, expect, it } from "vitest";
import {
  findDistricts,
  PARTNER_DISTRICTS,
  PARTNER_TOTAL,
  partnerStates,
} from "./partner-districts";
import { US_STATES } from "./us-states";

describe("partner districts", () => {
  it("holds 65 districts, each named once, in a state the map can draw", () => {
    expect(PARTNER_TOTAL).toBe(65);
    expect(new Set(PARTNER_DISTRICTS.map((d) => d.name)).size).toBe(65);
    for (const d of PARTNER_DISTRICTS) expect(US_STATES[d.state]).toBeTruthy();
  });

  it("groups them by state, most districts first", () => {
    const s = partnerStates();
    expect(s.map((x) => `${x.code} ${x.districts.length}`)).toEqual([
      "CA 12",
      "MA 10",
      "NJ 9",
      "NY 7",
      "IL 6",
      "PA 6",
      "CT 4",
      "MI 3",
      "WA 3",
      "MN 2",
      "CO 1",
      "MO 1",
      "OH 1",
    ]);
    expect(s.reduce((n, x) => n + x.districts.length, 0)).toBe(65);
  });

  it("finds a district by any words of its name or state, ignoring case and accents", () => {
    expect(findDistricts("newton").map((d) => d.name)).toEqual(["Newton Public Schools"]);
    expect(findDistricts("la canada")[0].name).toBe("La Cañada Unified School District");
    expect(findDistricts("connecticut")).toHaveLength(4);
    expect(findDistricts("  ")).toEqual([]);
    expect(findDistricts("springfield")).toEqual([]);
  });
});
