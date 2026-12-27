// @vitest-environment jsdom
// The search pages do one job each and lead into the funnel (founder, 2026-12-24): a score is measured, a
// goal is set, and both reach the plan-finder without going into the address.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countryAt } from "@/lib/marketing/search/countries";
import { takeOver } from "@/lib/onboarding/from-page";
import CollegeList from "./CollegeList";
import CountrySections from "./CountrySections";
import Programs from "./Programs";
import Worth from "./Worth";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

// 168 colleges and sixty programs are slow to search by role on a busy machine
vi.setConfig({ testTimeout: 30_000 });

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
      screen.getByText(/The average at Rice University is 1553. That's 280 points/)
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1280", goal: "1560" });
    expect(takeOver()).toEqual({});
  });

  it("finds a short name, and says why a college is not on the list", () => {
    render(<CollegeList />);
    const find = (value: string) =>
      fireEvent.change(screen.getByLabelText("Find a college"), { target: { value } });
    find("MIT");
    expect(screen.getByRole("button", { name: /Massachusetts Institute/ })).toBeInTheDocument();
    find("UCLA");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/doesn't consider SAT scores/)).toBeInTheDocument();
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

  it("measures the score against the programs at home first, then any field", () => {
    render(<Programs slug="pakistan" lang="en" home={pakistan.en.home} today="2026-12-24" />);
    type("1250");
    expect(screen.getByText(/Your score reaches 3 of these 10. The next one is 150/)).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /IBA Karachi BBA/ }));
    expect(screen.getByText("IBA Karachi, BBA: 210 points to go.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Engineering" }));
    // a goal belongs to the list it was picked in
    expect(screen.queryByText("IBA Karachi, BBA: 210 points to go.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Rutgers Engineering/ }));
    expect(
      screen.getByText("Rutgers, Engineering: 150 points to the start of its range.")
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1250", goal: "1400" });
  });

  it("aims for the top of a range once inside it, and rounds an average up to a real score", () => {
    render(
      <Programs slug="kenya" lang="en" home={countryAt("kenya")!.en.home} today="2026-12-24" />
    );
    fireEvent.click(screen.getByRole("button", { name: /^Harvard/ }));
    expect(goOn().goal).toBe("1560");
    fireEvent.click(screen.getByRole("button", { name: "Business" }));
    type("1300");
    fireEvent.click(screen.getByRole("button", { name: /Purdue Daniels Business/ }));
    expect(
      screen.getByText(/Purdue, Daniels Business: you're in the range. 110 more points/)
    ).toBeInTheDocument();
    expect(goOn()).toEqual({ score: "1300", goal: "1410" });
  });

  it("reads what a score is worth from the same number", () => {
    render(
      <>
        <Programs slug="kenya" lang="en" home={undefined} today="2026-12-24" />
        <Worth lang="en" />
      </>
    );
    type("1290");
    expect(screen.getAllByText("10 more points: $10,000 a year")).toHaveLength(2);
    expect(screen.getByText("$8,000 a year")).toBeInTheDocument();
    // with no score high enough, grades alone still pay at Mississippi and nothing does at Alabama
    type("1000");
    expect(screen.getByText("$9,500 a year")).toBeInTheDocument();
    expect(screen.getByText("Not yet")).toBeInTheDocument();
    type("1600");
    expect(screen.getAllByText("The top of its table")).toHaveLength(2);
  });

  it("shows a date with no center there, and drops a test that has been given", () => {
    const { rerender } = render(
      <CountrySections country={countryAt("tunisia")!} lang="en" today="2026-12-24" />
    );
    const row = (name: string) => screen.queryByRole("row", { name: new RegExp(`^${name}`) });
    expect(row("May 1")).toHaveTextContent("No center listed");
    expect(row("May 1")!.querySelector("[data-label]")).toBeNull();
    expect(row("June 5")!.querySelector("[data-label]")).not.toBeNull();
    rerender(<CountrySections country={countryAt("tunisia")!} lang="en" today="2027-03-07" />);
    expect(row("March 6")).toBeNull();
    expect(row("June 5")).toHaveTextContent("May 22, 4:59 a.m.");
  });

  it("drops a deadline and the advice built on a date once they have passed", () => {
    const { rerender } = render(
      <CountrySections country={pakistan} lang="en" today="2027-01-27" />
    );
    expect(screen.getByText(/applications close January 27/)).toBeInTheDocument();
    expect(screen.getByText(/build around March 6/)).toBeInTheDocument();
    rerender(<CountrySections country={pakistan} lang="en" today="2027-03-07" />);
    expect(screen.queryByText(/applications close January 27/)).toBeNull();
    expect(screen.queryByText(/build around March 6/)).toBeNull();
  });

  it("names the page each program's link opens", () => {
    const { container } = render(
      <CountrySections country={countryAt("kenya")!} lang="en" today="2026-12-24" />
    );
    const kensap = [
      ...container.querySelectorAll('.spp-more a[href="https://kensap.org/impact/"]'),
    ];
    expect(kensap).toHaveLength(8);
    for (const a of kensap) expect(a).toHaveTextContent("Read it on KenSAP's page");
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
    const switchTo = within(screen.getByRole("navigation", { name: "Langue" }));
    expect(switchTo.getByRole("link", { name: "English" })).toHaveAttribute(
      "href",
      "/sat-prep/morocco"
    );
    expect(switchTo.getByRole("link", { name: "Français" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "Mon plan d'étude" })).toBeInTheDocument();
    cleanup();
    render(<CountrySections country={countryAt("algeria")!} lang="fr" today="2026-12-24" />);
    expect(screen.getByRole("columnheader", { name: /heure d'Alger/ })).toBeInTheDocument();
  });
});
