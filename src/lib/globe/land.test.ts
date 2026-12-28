import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/marketing/search/countries";
import { COUNTRY, countryIn, SLUGS, squareOf } from "./land";
import { pace } from "./engine";
import { MARKS } from "./shader";

describe("the countries on the globe", () => {
  it("are exactly the countries with a page", () => {
    expect([...SLUGS].sort()).toEqual(COUNTRIES.map((c) => c.slug).sort());
    expect(SLUGS).toHaveLength(MARKS);
  });

  it("answer where they are", () => {
    const at = {
      india: [77.2, 28.6],
      pakistan: [73, 33.7],
      bangladesh: [90.4, 23.8],
      egypt: [31.2, 30],
      morocco: [-7, 32],
      algeria: [3, 30],
      tunisia: [9.8, 34],
      kenya: [37, 0],
    } as const;
    for (const [slug, spot] of Object.entries(at)) expect(countryIn(spot), slug).toBe(slug);
    // Paris, the middle of the Atlantic
    expect(countryIn([2.3, 48.9], 3)).toBeNull();
    expect(countryIn([-40, 10], 3)).toBeNull();
    // a finger just beside a small country still means it
    expect(countryIn([11.9, 34.5])).toBeNull();
    expect(countryIn([11.9, 34.5], 3)).toBe("tunisia");
  });

  it("each fit in their square, with room round them", () => {
    for (const s of SLUGS) {
      const [west, north, wide] = squareOf(s);
      expect(west).toBeLessThan(COUNTRY[s].west);
      expect(north).toBeGreaterThan(COUNTRY[s].north);
      expect(wide).toBeGreaterThan(COUNTRY[s].size);
    }
  });

  it("stay in front longer than the oceans", () => {
    for (const s of SLUGS) expect(pace(COUNTRY[s].middle[0]), s).toBe(3);
    expect(pace(-150)).toBeGreaterThan(12);
  });
});
