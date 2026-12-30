// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NextPages, { NEXT, type NextFrom } from "./NextPages";
import { ROUTES, SITE_PAGES } from "./routes";

const ALL = Object.keys(NEXT) as NextFrom[];

describe("where to go next", () => {
  it("leads every page on to two others, never to itself", () => {
    for (const from of ALL) {
      const { unmount } = render(<NextPages from={from} />);
      const links = screen.getAllByRole("link");
      expect(links, from).toHaveLength(2);
      for (const a of links) {
        expect(a.getAttribute("href"), from).not.toBe(ROUTES[from]);
        expect(SITE_PAGES as readonly string[]).toContain(a.getAttribute("href"));
        expect(a.querySelector(":scope > span")?.textContent, from).toBeTruthy();
      }
      unmount();
    }
  });

  it("is on every marketing page but the home page and the seat form", () => {
    for (const route of SITE_PAGES) {
      if (route === ROUTES.home || route === ROUTES.reserve) continue;
      const page = readFileSync(`src/app/(site)${route}/page.tsx`, "utf8");
      const from = page.match(/next="(\w+)"/)?.[1] as NextFrom | undefined;
      expect(from && ROUTES[from], route).toBe(route);
    }
  });
});
