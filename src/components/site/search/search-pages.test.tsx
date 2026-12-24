// @vitest-environment jsdom
// The search pages do one job each and lead into the funnel (founder, 2026-12-24): a score is measured, a
// goal is set, and both reach the plan-finder without going into the address.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countryAt } from "@/lib/marketing/search/countries";
import { takeOver } from "@/lib/onboarding/from-page";
import CollegeList from "./CollegeList";
import CountryCheck from "./CountryCheck";
import CountrySections from "./CountrySections";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const type = (value: string) =>
  fireEvent.change(screen.getAllByLabelText("Your SAT score")[0], { target: { value } });
const goOn = () => {
  const plan = screen.getByRole("link", { name: "Get your study plan" });
  expect(plan).toHaveAttribute("href", "/onboarding");
  // jsdom cannot change pages; the press still runs
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  return takeOver();
};

describe("the college list", () => {
  it("puts the score in its place and carries it, and the college's average, to the plan-finder", () => {
    render(<CollegeList />);
    type("1280");
    fireEvent.click(screen.getByRole("button", { name: /Rice University/ }));
    expect(
      screen.getByText(/The average at Rice University is 1553. That's 273 points/)
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1280", goal: "1560" });
    expect(takeOver()).toEqual({});
  });

  it("never passes on the number the page opened with as the visitor's own score", () => {
    render(<CollegeList />);
    expect(goOn()).toEqual({});
  });

  it("opens on a score given before, and says when one is not an SAT score", () => {
    localStorage.setItem("karman:known", JSON.stringify({ score: "1340" }));
    render(<CollegeList />);
    expect(screen.getAllByLabelText("Your SAT score")[0]).toHaveValue("1340");
    type("9999");
    expect(screen.getByText(/run from 400 to 1600/)).toBeInTheDocument();
    // what was measured stays on the last real score
    expect(within(screen.getByRole("table")).getByText("1340")).toBeInTheDocument();
  });
});

describe("a country page", () => {
  const pakistan = countryAt("pakistan")!;

  it("measures the score against each university's own rule", () => {
    render(<CountryCheck slug="pakistan" lang="en" use={pakistan.en.use} today="2026-12-24" />);
    type("1250");
    fireEvent.click(screen.getByRole("button", { name: "Habib University: 150 points to go" }));
    // both sections have to be there too, so the page never says a total alone is enough
    expect(screen.getByRole("button", { name: "NUST: Your total is there" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^LUMS/ })).toBeNull();
    expect(goOn()).toEqual({ score: "1250", goal: "1400" });
  });

  it("shows a date with no center there, and drops a test that has been given", () => {
    const { rerender } = render(
      <CountrySections country={countryAt("tunisia")!} lang="en" today="2026-12-24" />
    );
    const row = (name: string) => screen.queryByRole("row", { name: new RegExp(`^${name}`) });
    expect(row("May 1")).toHaveTextContent("No center listed");
    rerender(<CountrySections country={countryAt("tunisia")!} lang="en" today="2027-03-07" />);
    expect(row("March 6")).toBeNull();
    expect(row("June 5")).toHaveTextContent("May 22, 4:59 a.m.");
  });

  it("says a total is not the whole rule, and drops a deadline once it has passed", () => {
    const { rerender } = render(
      <CountryCheck slug="pakistan" lang="en" use={pakistan.en.use} today="2027-01-27" />
    );
    expect(screen.getByText(/applications close January 27/)).toBeInTheDocument();
    type("1250");
    fireEvent.click(screen.getByRole("button", { name: "NUST: Your total is there" }));
    expect(
      screen.getByText(/reaches the 1100 that NUST asks for. Read the rest/)
    ).toBeInTheDocument();
    rerender(<CountryCheck slug="pakistan" lang="en" use={pakistan.en.use} today="2027-01-28" />);
    expect(screen.queryByText(/applications close January 27/)).toBeNull();
  });

  it("shows the late deadline and its price, then that registration is closed", () => {
    const kenya = countryAt("kenya")!;
    const { rerender } = render(<CountrySections country={kenya} lang="en" today="2027-02-21" />);
    const march = () => screen.getByRole("row", { name: /^March 6/ });
    expect(march()).toHaveTextContent("Late, $38 more: February 24, 7:59 a.m.");
    rerender(<CountrySections country={kenya} lang="en" today="2027-02-25" />);
    expect(march()).toHaveTextContent("Registration closed");
  });

  it("is marked as French, and links to its English version", () => {
    const { container } = render(
      <CountrySections country={countryAt("morocco")!} lang="fr" today="2026-12-24" />
    );
    expect(container.firstElementChild).toHaveAttribute("lang", "fr");
    expect(screen.getByRole("link", { name: "Read this page in English" })).toHaveAttribute(
      "href",
      "/sat-prep/morocco"
    );
    expect(screen.getByRole("link", { name: "Mon plan d'étude" })).toBeInTheDocument();
    cleanup();
    render(<CountrySections country={countryAt("algeria")!} lang="fr" today="2026-12-24" />);
    expect(screen.getByText("Dates limites, heure d'Alger")).toBeInTheDocument();
  });
});
