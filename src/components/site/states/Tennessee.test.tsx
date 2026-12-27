// @vitest-environment jsdom
// Tennessee's page lights each award the score has reached, draws each one's line as far across senior year as it
// still takes a new score, and hands the next score to the plan-finder.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Tennessee from "./Tennessee";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  // the day the page was checked: late December of the class of 2027's senior year
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T15:00:00Z") });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const slide = (value: string) =>
  fireEvent.change(document.getElementById("tn-score")!, { target: { value } });
const rows = () =>
  [...screen.getByRole("list", { name: "How long a better score still counts" }).children].map(
    (li) => [
      `${li.querySelector("a")!.textContent}: ${li.querySelector("b")!.textContent}`,
      li.querySelector(".tn-says")!.textContent,
      li.hasAttribute("data-on"),
      li.hasAttribute("data-shut"),
    ]
  );

it("a junior with 1100 has three on, and every other line says how far and for how much", () => {
  render(<Tennessee />);
  slide("1100");
  expect(rows()).toEqual([
    [
      "UT Knoxville: Guaranteed admission",
      "60 points to go for guaranteed admission.",
      false,
      false,
    ],
    ["Middle Tennessee: Guaranteed scholarship", "On: at least $3,500 a year.", true, false],
    ["UT Knoxville: Volunteer Scholarship", "200 points to go for $3,000 a year.", false, false],
    ["Tennessee Tech: Presidential Scholars", "30 points to go for $3,000 a year.", false, false],
    ["Memphis: Merit scholarship", "On: $3,500 a year. 60 more points pay $5,000.", true, false],
    [
      "East Tennessee State: Academic Performance Scholarship",
      "100 points to go for $2,000 a year.",
      false,
      false,
    ],
    ["The state: HOPE Scholarship", "On: up to $4,500 a year.", true, false],
    [
      "The state: General Assembly Merit Scholarship",
      "230 points to go for up to $1,000 a year on top of HOPE.",
      false,
      false,
    ],
  ]);
  expect(document.querySelector(".tn-count")).toHaveTextContent("3 of 8 are on");
  expect(document.querySelector(".tn-sum .st-next")).toHaveTextContent(
    "Next: 30 more points switch on $3,000 a year at Tennessee Tech's Presidential Scholars. A new score counts there until January 15."
  );
  expect(document.querySelector(".tn-now")).toHaveTextContent("Today: junior year");
});

it("for a senior in late December, UT's admission and Middle Tennessee have closed", () => {
  render(<Tennessee />);
  slide("1100");
  fireEvent.click(screen.getByRole("radio", { name: "2027" }));
  const now = rows();
  expect(now[0]).toEqual([
    "UT Knoxville: Guaranteed admission",
    "Closed for the class of 2027. It stopped counting new scores on November 1.",
    false,
    true,
  ]);
  expect(now[1]).toEqual([
    "Middle Tennessee: Guaranteed scholarship",
    "On: at least $3,500 a year. New scores stopped counting on December 1.",
    true,
    true,
  ]);
  expect(now.slice(2).every(([, , , shut]) => !shut)).toBe(true);
  expect(document.querySelector(".tn-now")).toHaveTextContent(/^Today$/);
  expect(document.querySelector(".tn-note")).toHaveTextContent("fall 2027");
});

it("each line is drawn as far across the year as it takes a new score", () => {
  render(<Tennessee />);
  const reach = [...document.querySelectorAll<HTMLElement>(".tn-year ul > li")].map((li) =>
    li.style.getPropertyValue("--reach")
  );
  expect(reach).toEqual([
    "25.21%",
    "33.42%",
    "41.64%",
    "45.75%",
    "58.36%",
    "100.00%",
    "100.00%",
    "100.00%",
  ]);
});

it("the next score that still adds something goes to the plan-finder as the goal", () => {
  render(<Tennessee />);
  slide("1100");
  const plan = screen.getAllByRole("link", { name: "Get a study plan for 1130" })[0];
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1100", goal: "1130" });
});

it("every slider and choice on the page has its own name to answer to", () => {
  render(<Tennessee />);
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
