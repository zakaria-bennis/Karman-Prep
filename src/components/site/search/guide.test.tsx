// @vitest-environment jsdom
// An admissions guide as a reader meets it: links that work, and no deadline left up after its day.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { countryAt } from "@/lib/marketing/search/countries";
import { guideAt } from "@/lib/marketing/search/guides";
import Guide, { rich } from "./Guide";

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

it("lists its parts, and each one is there", () => {
  const { container } = show("2026-12-24");
  const parts = container.querySelectorAll<HTMLAnchorElement>(".gd-parts a");
  expect(parts.length).toBeGreaterThan(8);
  for (const a of parts) expect(container.querySelector(a.getAttribute("href")!)).not.toBeNull();
  expect(screen.getAllByRole("link", { name: "Take the free practice test" })).toHaveLength(2);
});

it("takes a deadline off the page the day after it", () => {
  show("2027-01-15");
  expect(screen.getByText(/Grinnell, Macalester and Oberlin: January 15/)).toBeInTheDocument();
  expect(screen.queryByText(/Bates: January 10/)).toBeNull();
  cleanup();
  show("2027-01-16");
  expect(screen.queryByText(/Grinnell, Macalester and Oberlin: January 15/)).toBeNull();
});
