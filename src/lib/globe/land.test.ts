import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COUNTRIES } from "@/lib/marketing/search/countries";
import { STATE_DOORS } from "@/lib/marketing/search/states/doors";
import { DISTRICT_DOORS } from "@/lib/marketing/search/states/districts";
import { PARTNER_DISTRICTS, STATE_NAMES } from "@/data/partners/partner-districts";
import { pace, PLACE, placeIn, SLUGS } from "./land";
import { lineShapes, placeShapes, runsIn, stepped } from "./lines";

describe("the places on the globe", () => {
  it("are exactly the ones in the list beside it, and the states of the partner districts", () => {
    const listed = [...COUNTRIES, ...STATE_DOORS, ...DISTRICT_DOORS].map((d) => d.slug);
    expect([...SLUGS].sort()).toEqual(listed.sort());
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
      georgia: [-84.4, 33.7],
      texas: [-97.7, 30.3],
      louisiana: [-91.2, 30.5],
      tennessee: [-86.8, 36.2],
      mississippi: [-90.2, 32.3],
      florida: [-81.4, 28.5],
      "south-carolina": [-81, 34],
      "west-virginia": [-81.6, 38.3],
    } as const;
    for (const [slug, spot] of Object.entries(at)) expect(placeIn(spot), slug).toBe(slug);
    // Paris, the middle of the Atlantic
    expect(placeIn([2.3, 48.9], 3)).toBeNull();
    expect(placeIn([-40, 10], 3)).toBeNull();
    // a finger just beside a small one still means it
    expect(placeIn([11.9, 34.5])).toBeNull();
    expect(placeIn([11.9, 34.5], 3)).toBe("tunisia");
  });

  it("hold every partner district inside its own state", () => {
    for (const d of PARTNER_DISTRICTS)
      expect(placeIn([d.lon, d.lat], 0.5), d.name).toBe(
        STATE_NAMES[d.state].toLowerCase().replace(/ /g, "-")
      );
  });

  it("stay in front longer than the oceans", () => {
    for (const s of SLUGS) expect(pace(PLACE[s].middle[0]), s).toBeCloseTo(3.2);
    expect(pace(-160)).toBeGreaterThan(12);
    expect(pace(170)).toBeGreaterThan(12);
  });
});

describe("the globe's lines", () => {
  const bytes = readFileSync("public/globe/lines.bin");
  const file = new Int16Array(new Uint8Array(bytes).buffer);

  it("are coasts, borders and state lines, each on the Earth", () => {
    const seen = new Set<number>();
    for (const [kind, run] of runsIn(file)) {
      seen.add(kind);
      expect(run.length).toBeGreaterThan(1);
      for (const [lon, lat] of run)
        if (Math.abs(lon) > 180 || Math.abs(lat) > 90) throw new Error(`${lon} ${lat}`);
    }
    expect([...seen].sort()).toEqual([0, 1, 2]);
  });

  it("follow a long border in short steps", () => {
    const run = stepped([
      [-123, 49],
      [-95, 49],
    ]);
    expect(run.length).toBeGreaterThan(15);
    expect(run.every((p) => p[1] === 49)).toBe(true);
  });

  it("make shapes with no broken numbers", () => {
    for (const g of [lineShapes(file), placeShapes()])
      for (const a of Object.values(g.attributes)) expect(a.array.some(Number.isNaN)).toBe(false);
  });
});
