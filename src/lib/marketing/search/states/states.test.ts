// The state pages: every one is listed, has its pictures, and names an official page for its numbers. What each
// article says is in article.test.ts.
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { HELD_PAGES, SITE_PAGES, STATE_PAGES } from "@/components/site/routes";
import { llmsText } from "@/lib/marketing/llms";
import { PUBLIC_SITEMAP_PATHS } from "@/lib/marketing/public-pages";
import { ARTICLES, BUILT_STATES, STATES, statePath } from "./index";

it("every state is listed, and has its pictures, by day and by night, for both shapes of screen", () => {
  expect([...STATE_PAGES]).toEqual(STATES.map((s) => statePath(s.facts.slug)));
  for (const { facts } of BUILT_STATES)
    for (const hour of ["day", "night", "day-tall", "night-tall"])
      expect(existsSync(`public/states/${facts.slug}-${hour}.webp`), `${facts.slug} ${hour}`).toBe(
        true
      );
});

it("a page that waits for a yes is on no list, and its address is not found", () => {
  for (const at of HELD_PAGES) {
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
  // Education Policy Commission, which runs cfwv.com, and Georgia's Student Finance Commission.
  // Louisiana's student aid office wrote its TOPS guide; the copy to link to is on a school district's site
  for (const [, url] of facts.sources)
    expect(url).toMatch(
      /^https:\/\/(([^/]+\.)?(gov|edu|floridastudentfinancialaidsg\.org|cfwv\.com|gafutures\.org|gsfc\.org)\/|resources\.finalsite\.net\/images\/.+\/TOPSGuide26-27\.pdf$)/
    );
});

it("a page's words are only words: the server cannot hand a function to the visitor's browser", () => {
  // one that tried stopped the whole site from building (2026-12-25)
  for (const words of ARTICLES) expect(JSON.parse(JSON.stringify(words))).toEqual(words);
});
