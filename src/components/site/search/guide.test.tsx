// @vitest-environment jsdom
// An admissions guide as a reader meets it: links that work, and no deadline left up after its day.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { countryAt } from "@/lib/marketing/search/countries";
import { guideAt, guidePath, GUIDES, GUIDES_FR } from "@/lib/marketing/search/guides";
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

const ALL = [
  ...GUIDES.map((guide) => ({ guide, slug: guide.slug, lang: "en" as const })),
  ...GUIDES_FR.map((guide) => ({ guide, slug: guide.slug, lang: "fr" as const })),
];
const BUTTON = { en: "Take the free practice test", fr: "Passer le test blanc gratuit" };

it("opens in English, with French one press away where there is a French guide", () => {
  const at = (slug: string) => (
    <Guide guide={guideAt(slug)!} country={countryAt(slug)!} today="2026-12-24" />
  );
  const { container } = render(at("morocco"));
  const both = within(screen.getByRole("navigation", { name: "Language" }));
  expect(both.getByRole("link", { name: "English" })).toHaveAttribute("aria-current", "page");
  expect(both.getByRole("link", { name: "Français" })).toHaveAttribute(
    "href",
    "/sat-prep/morocco/fr/us-universities"
  );
  // before the heading, so nobody has to look for it
  expect(container.querySelector(".sp-open")!.firstElementChild).toHaveClass("sp-lang");
  cleanup();
  render(at("kenya"));
  expect(screen.queryByRole("navigation", { name: "Language" })).toBeNull();
});

it("writes a French page's own words and numbers in French", () => {
  const { container } = render(
    <Guide
      guide={guideAt("morocco", "fr")!}
      country={countryAt("morocco")!}
      lang="fr"
      today="2026-12-24"
    />
  );
  for (const part of container.children) expect(part).toHaveAttribute("lang", "fr");
  const row = screen.getByRole("row", { name: /Bowdoin/ }).textContent!.replace(/\s/g, " ");
  expect(row).toContain("1,3 %76 sur 6 041");
  expect(row).toContain("84 882 $ en moyenne pour 102 étudiants");
  expect(screen.getByRole("link", { name: "Préparer le SAT au Maroc" })).toHaveAttribute(
    "href",
    "/sat-prep/morocco/fr"
  );
  expect(container.textContent).not.toMatch(
    /International students|admitted|on average|Last updated/
  );
});

describe.each(ALL)("the $lang guide for $slug", ({ guide, lang }) => {
  const country = countryAt(guide.slug)!;

  it("lists its parts, and each one is there", () => {
    const { container } = render(
      <Guide guide={guide} country={country} lang={lang} today="2026-12-24" />
    );
    const parts = [...container.querySelectorAll<HTMLAnchorElement>(".gd-parts a")];
    expect(parts.length).toBeGreaterThan(8);
    for (const a of parts) expect(container.querySelector(a.hash), a.hash).not.toBeNull();
    expect(screen.getAllByRole("link", { name: BUTTON[lang] })).toHaveLength(2);
    // no mark of a link or of bold type is left for a reader to see
    expect(container.querySelector(".gd-text")!.textContent).not.toMatch(/\*\*|\]\(|undefined/);
  });

  it("and its country page lead to each other, to parts that exist", () => {
    const { container, unmount } = render(
      <Guide guide={guide} country={country} lang={lang} today="2026-12-24" />
    );
    const to = [...container.querySelectorAll<HTMLAnchorElement>(".gd-text a[href^='/sat-prep/']")];
    const anchors = to.map((a) => a.hash).filter(Boolean);
    unmount();
    const page = render(<CountrySections country={country} lang={lang} today="2026-12-24" />);
    for (const hash of anchors) expect(page.container.querySelector(hash), hash).not.toBeNull();
    expect(screen.getByRole("link", { name: guide.door })).toHaveAttribute(
      "href",
      guidePath(guide.slug, lang)
    );
  });
});
