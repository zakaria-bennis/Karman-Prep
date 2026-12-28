// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { STATES, statePath } from "@/lib/marketing/search/states";
import { HELD_PAGES, ROUTES } from "../routes";
import OtherStates from "./OtherStates";

afterEach(cleanup);

it("leads from each state to every other one that is open, and to the college list", () => {
  for (const { facts } of STATES) {
    render(<OtherStates here={facts.slug} />);
    const to = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    const others = STATES.filter((s) => s.facts.slug !== facts.slug);
    expect(to).toEqual([...others.map((s) => statePath(s.facts.slug)), ROUTES.collegeScores]);
    expect(to.some((href) => HELD_PAGES.includes(href ?? ""))).toBe(false);
    cleanup();
  }
});
