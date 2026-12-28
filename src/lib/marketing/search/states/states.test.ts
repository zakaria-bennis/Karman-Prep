// The state pages: every number has a source, no university is measured by a score the SAT can't give, and what
// the score box says is true at each edge.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HELD_PAGES, SITE_PAGES, STATE_PAGES } from "@/components/site/routes";
import { llmsText } from "@/lib/marketing/llms";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/marketing/public-pages";
import { ALABAMA_PAGE } from "./alabama";
import { FLORIDA, FLORIDA_PAGE } from "./florida";
import { GEORGIA_PAGE } from "./georgia";
import { KENTUCKY_PAGE } from "./kentucky";
import { LOUISIANA_PAGE } from "./louisiana";
import { CAROLINA_PAGE } from "./south-carolina";
import { TENNESSEE_PAGE } from "./tennessee";
import { TEXAS_PAGE } from "./texas";
import { WEST_VIRGINIA_PAGE } from "./west-virginia";
import { BUILT_STATES, STATES, statePath } from "./index";
import { reach, says, standing } from "./measure";
import type { ClassOf } from "./types";

const YEARS: readonly ClassOf[] = [2027, 2028];

it("every state is listed, and has its scene's still pictures", () => {
  expect([...STATE_PAGES]).toEqual(STATES.map((s) => statePath(s.facts.slug)));
  for (const { facts } of BUILT_STATES)
    for (const hour of ["day", "night", "day-tall", "night-tall"])
      expect(existsSync(`public/states/${facts.slug}-${hour}.webp`), `${facts.slug} ${hour}`).toBe(
        true
      );
});

it("a page that waits for a yes is on no list, and its address is not found", () => {
  // a country that waits is checked in countries/countries.test.ts: its page is drawn from the address
  for (const at of HELD_PAGES.filter((page) => page.startsWith("/sat-scores/"))) {
    expect(SITE_PAGES as readonly string[]).not.toContain(at);
    expect(PUBLIC_SITEMAP_PATHS as readonly string[]).not.toContain(at);
    expect(llmsText(new Date("2026-12-25"))).not.toContain(at);
    expect(STATES.map((s) => statePath(s.facts.slug))).not.toContain(at);
    expect(readFileSync(`src/app/(site)${at}/page.tsx`, "utf8")).toContain("notFound()");
  }
});

it.each(BUILT_STATES)("$facts.name: every source is an official page", ({ facts }) => {
  expect(facts.sources.length).toBeGreaterThan(0);
  // the ones that end otherwise are the states' own: Florida's student aid office, West Virginia's Higher
  // Education Policy Commission, which runs cfwv.com, Georgia's Student Finance Commission, Tennessee's
  // Student Assistance Corporation, whose College for TN site holds the HOPE rules, Kentucky's Higher
  // Education Assistance Authority (kheaa.com), the Kentucky Department of Education's own bulletins, and
  // Alabama's Department of Education, at alabamaachieves.org
  for (const [, url] of facts.sources)
    expect(url).toMatch(
      /^https:\/\/(([^/]+\.)?(gov|edu|floridastudentfinancialaidsg\.org|cfwv\.com|gafutures\.org|gsfc\.org|collegefortn\.org|kheaa\.com|alabamaachieves\.org)\/|content\.govdelivery\.com\/accounts\/KYDE\/)/
    );
});

describe("Florida", () => {
  const facts = FLORIDA;
  it("has scores the SAT can give, in order", () => {
    for (const year of YEARS) {
      const needs = facts.awards.map((a) => a.needs[year]);
      expect(needs).toEqual([...needs].sort((a, b) => a - b));
      for (const n of needs) expect(n % 10).toBe(0);
    }
    // the water line needs the hardest to get into at the top
    const starts = facts.colleges.map((c) => c.from);
    expect(starts).toEqual([...starts].sort((a, b) => b - a));
    for (const c of facts.colleges) {
      expect(c.from % 10 || c.to % 10, c.name).toBe(0);
      expect(c.from, c.name).toBeLessThan(c.to);
      expect(c.url, c.name).toMatch(/^https:\/\/[^/]+\.edu\//);
      if (c.logo)
        for (const hour of ["", "night/"])
          expect(existsSync(`public/site/schools/${hour}${c.logo}.svg`), c.name).toBe(true);
    }
  });

  it("says what a score reaches at each edge, for each class", () => {
    const [low, high] = facts.awards;
    for (const year of YEARS) {
      expect(says(facts.awards, year, low.needs[year] - 10)).toContain(
        `10 points from ${low.name}, at ${low.needs[year]}`
      );
      expect(says(facts.awards, year, low.needs[year])).toContain(
        `meets the score for ${low.name}`
      );
      expect(reach(facts.awards, year, low.needs[year]).togo).toBe(
        high.needs[year] - low.needs[year]
      );
      const top = says(facts.awards, year, 1600);
      expect(top).toContain(`meets the score for ${high.name}`);
      expect(top).not.toMatch(/more points|undefined|null/);
    }
  });
});

it("a page's words are only words: the server cannot hand a function to the visitor's browser", () => {
  // one that tried stopped the whole site from building (2026-12-25)
  for (const words of [
    FLORIDA_PAGE,
    CAROLINA_PAGE,
    WEST_VIRGINIA_PAGE,
    GEORGIA_PAGE,
    TEXAS_PAGE,
    TENNESSEE_PAGE,
    LOUISIANA_PAGE,
    KENTUCKY_PAGE,
    ALABAMA_PAGE,
  ])
    expect(JSON.parse(JSON.stringify(words))).toEqual(words);
});

it("a score is above, in or below a university's range", () => {
  const uf = FLORIDA.colleges[0];
  expect(standing(uf.from - 10, uf)).toBe("10 points to go");
  expect(standing(uf.from, uf)).toBe("In the range");
  expect(standing(uf.to, uf)).toBe("In the range");
  expect(standing(uf.to + 10, uf)).toBe("Above the range");
});

it("Florida's table says what its facts say", () => {
  const [medallion, academic] = FLORIDA.awards;
  const { rows } = FLORIDA_PAGE.money;
  expect(rows[1]).toEqual([
    "SAT, class of 2027",
    ...[medallion, academic].map((a) => String(a.needs[2027])),
  ]);
  expect(rows[2]).toEqual([
    "SAT, class of 2028",
    ...[medallion, academic].map((a) => String(a.needs[2028])),
  ]);
  expect(rows[0][1]).toContain(medallion.share);
  expect(rows[0][2]).toContain(academic.share);
  // founder: never a line that says the SAT isn't needed
  expect(JSON.stringify(FLORIDA_PAGE)).not.toMatch(/test.optional|not (needed|required)|—/i);
});
