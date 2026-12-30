import { geoAlbersUsa } from "d3";
import { describe, expect, it } from "vitest";
import {
  findDistricts,
  PARTNER_DISTRICTS,
  PARTNER_TOTAL,
  partnerStates,
} from "./partner-districts";
import { PARTNER_SPREAD } from "./partner-spread";
import { US_SCALE, US_STATES, US_TRANSLATE } from "./us-states";
import { US_STATES_FINE } from "./us-states-fine";

/** Whether a point on the map lies inside a state's outline: a line from it to the edge of the map crosses
 *  the outline an odd number of times. */
function inside([x, y]: [number, number], outline: string): boolean {
  let odd = false;
  for (const ring of outline.split("M").filter(Boolean)) {
    const p = [...ring.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]);
    for (let i = 0, j = p.length - 1; i < p.length; j = i++)
      if (
        p[i][1] > y !== p[j][1] > y &&
        x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
      )
        odd = !odd;
  }
  return odd;
}

describe("partner districts", () => {
  it("holds 65 districts, each named once, in a state the map can draw", () => {
    expect(PARTNER_TOTAL).toBe(65);
    expect(new Set(PARTNER_DISTRICTS.map((d) => d.name)).size).toBe(65);
    for (const d of PARTNER_DISTRICTS) expect(US_STATES[d.state]).toBeTruthy();
  });

  it("puts every district's dot inside its own state's Census outline, and in no other", () => {
    const project = geoAlbersUsa().scale(US_SCALE).translate(US_TRANSLATE);
    const found = PARTNER_DISTRICTS.map((d) => [
      d.name,
      ...Object.keys(US_STATES_FINE).filter((s) =>
        inside(project([d.lon, d.lat])!, US_STATES_FINE[s])
      ),
    ]);
    expect(found).toEqual(PARTNER_DISTRICTS.map((d) => [d.name, d.state]));
  });

  it("keeps every dot of the whole map inside its own state and within 14 units of its town", () => {
    const project = geoAlbersUsa().scale(US_SCALE).translate(US_TRANSLATE);
    expect(Object.keys(PARTNER_SPREAD)).toEqual(PARTNER_DISTRICTS.map((d) => d.name));
    for (const d of PARTNER_DISTRICTS) {
      const [x, y] = PARTNER_SPREAD[d.name];
      const town = project([d.lon, d.lat])!;
      expect(inside([x, y], US_STATES[d.state]), d.name).toBe(true);
      expect(Math.hypot(x - town[0], y - town[1]), d.name).toBeLessThanOrEqual(14);
    }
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
