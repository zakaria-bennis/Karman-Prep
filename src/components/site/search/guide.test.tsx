// @vitest-environment jsdom
// An admissions guide as a reader meets it: links that work, and no deadline left up after its day.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { countryAt } from "@/lib/marketing/search/countries";
import { guideAt, guidePath, GUIDES } from "@/lib/marketing/search/guides";
import CountrySections from "./CountrySections";
import Guide, { rich } from "./Guide";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
vi.setConfig({ testTimeout: 30_000 });
afterEach(cleanup);
const show = (today: string) =>
  render(<Guide guide={guideAt("pakistan")!} country={countryAt("pakistan")!} today={today} />);

it("turns [words](url) into a link and **words** into bold", () => {
  render(<p>{rich("Ask **early**. [Yale](https://yale.edu/a_b) and [us](/contact).")}</p>);
  expect(screen.getByText("early").tagName).toBe("STRONG");
  expect(screen.getByRole("link", { name: "Yale" })).toHaveAttribute(
    "href",
    "https://yale.edu/a_b"
  );
  expect(screen.getByRole("link", { name: "us" })).not.toHaveAttribute("rel");
});

it("takes a deadline off the page the day after it", () => {
  show("2027-01-15");
  expect(screen.getByText(/Grinnell, Macalester and Oberlin: January 15/)).toBeInTheDocument();
  expect(screen.queryByText(/Bates: January 10/)).toBeNull();
  cleanup();
  show("2027-01-16");
  expect(screen.queryByText(/Grinnell, Macalester and Oberlin: January 15/)).toBeNull();
});

it("drops the whole part for this year's applicants once its last deadline is past", () => {
  const { container } = show("2027-05-04");
  expect(container.querySelector("#late")).toBeNull();
  expect(container.querySelector('.gd-parts a[href="#late"]')).toBeNull();
  expect(screen.queryByText(/the next test is March 6/)).toBeNull();
});

describe.each(GUIDES)("the guide for $slug", (guide) => {
  const country = countryAt(guide.slug)!;

  it("lists its parts, and each one is there", () => {
    const { container } = render(<Guide guide={guide} country={country} today="2026-12-24" />);
    const parts = [...container.querySelectorAll<HTMLAnchorElement>(".gd-parts a")];
    expect(parts.length).toBeGreaterThan(8);
    for (const a of parts) expect(container.querySelector(a.hash), a.hash).not.toBeNull();
    expect(screen.getAllByRole("link", { name: "Take the free practice test" })).toHaveLength(2);
    // no mark of a link or of bold type is left for a reader to see
    expect(container.querySelector(".gd-text")!.textContent).not.toMatch(/\*\*|\]\(|undefined/);
  });

  it("and its country page lead to each other, to parts that exist", () => {
    const { container, unmount } = render(
      <Guide guide={guide} country={country} today="2026-12-24" />
    );
    const to = [...container.querySelectorAll<HTMLAnchorElement>(".gd-text a[href^='/sat-prep/']")];
    const anchors = to.map((a) => a.hash).filter(Boolean);
    unmount();
    const page = render(<CountrySections country={country} lang="en" today="2026-12-24" />);
    for (const hash of anchors) expect(page.container.querySelector(hash), hash).not.toBeNull();
    expect(screen.getByRole("link", { name: guide.door })).toHaveAttribute(
      "href",
      guidePath(guide.slug)
    );
  });
});
