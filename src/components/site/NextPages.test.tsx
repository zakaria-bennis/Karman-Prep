// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NextPages, { NEXT, type NextFrom } from "./NextPages";
import { GUIDE_PAGES, ROUTES, SAT_PREP_PAGES, SITE_PAGES, STATE_PAGES } from "./routes";

const ALL = Object.keys(NEXT) as NextFrom[];
/** Pages drawn from the address by one file each: every country's page, and every country's guide. */
type Drawn = "country" | "guide" | "state";
const FROM_ADDRESS: readonly string[] = [...SAT_PREP_PAGES, ...GUIDE_PAGES, ...STATE_PAGES];

describe("where to go next", () => {
  it("leads every page on to two others, never to itself", () => {
    for (const from of ALL) {
      const { unmount } = render(<NextPages from={from} />);
      const links = screen.getAllByRole("link");
      expect(links, from).toHaveLength(2);
      for (const a of links) {
        if (from !== "country" && from !== "guide" && from !== "state")
          expect(a.getAttribute("href"), from).not.toBe(ROUTES[from]);
        expect(SITE_PAGES as readonly string[]).toContain(a.getAttribute("href"));
        expect(a.querySelector(":scope > span")?.textContent, from).toBeTruthy();
      }
      unmount();
    }
  });

  it("is on every marketing page but the home page and the seat form", () => {
    for (const from of ["country", "guide"] satisfies Drawn[])
      expect(readFileSync(`src/components/site/search/${from}-route.tsx`, "utf8")).toContain(
        `next="${from}"`
      );
    // a state's article takes it from the frame that every article shares
    const article = readFileSync("src/components/site/states/state-article-page.tsx", "utf8");
    expect(article).toContain('next="state"');
    for (const route of STATE_PAGES)
      expect(readFileSync(`src/app/(site)${route}/page.tsx`, "utf8"), route).toMatch(
        /next="state"|<StateArticlePage /
      );
    for (const route of SITE_PAGES) {
      if (FROM_ADDRESS.includes(route)) continue;
      if (route === ROUTES.home || route === ROUTES.reserve) continue;
      const page = readFileSync(`src/app/(site)${route}/page.tsx`, "utf8");
      const from = page.match(/next="(\w+)"/)?.[1] as Exclude<NextFrom, Drawn> | undefined;
      expect(from && ROUTES[from], route).toBe(route);
    }
  });
});
