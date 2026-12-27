// @vitest-environment jsdom
// Texas's page opens a door for each university whose own rule admits this rank and this score, turns Texas
// Tech's table to the visitor's GPA, and hands the next score to the plan-finder.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Texas from "./Texas";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const doors = () =>
  [...screen.getByRole("list", { name: "The doors your score opens" }).children].map((li) => [
    li.querySelector("a")!.textContent,
    li.querySelector(".tx-lock")!.textContent,
    li.querySelector("span")!.textContent,
    li.hasAttribute("data-open"),
  ]);

it("in the second quarter, a 1100 opens North Texas and Texas State and says how far the others are", () => {
  render(<Texas />);
  slide("tx-score", "1100");
  expect(doors()).toEqual([
    ["North Texas", "Asks 1100", "Open with your score", true],
    ["Texas State", "Asks 1090", "Open with your score", true],
    ["Texas Tech", "Asks 1240", "140 points to go", false],
    ["Houston", "Asks 1250", "150 points to go", false],
    ["UT Dallas", "No score", "No sure score at this rank", false],
    ["Texas A&M", "No score", "No sure score at this rank", false],
    ["UT Austin", "No score", "No sure score at this rank", false],
  ]);
  expect(document.querySelector(".tx-count")).toHaveTextContent("2 of 7 doors open for sure");
});

it("the top 5% find every door open by rank, whatever the score", () => {
  render(<Texas />);
  slide("tx-score", "900");
  fireEvent.click(screen.getByRole("radio", { name: "Top 5%" }));
  expect(
    doors().every(([, lock, says, open]) => open && lock === "Your rank" && says === "Open by rank")
  ).toBe(true);
  fireEvent.click(screen.getByRole("radio", { name: "Top 10%" }));
  expect(doors().at(-1)).toEqual(["UT Austin", "No score", "No sure score at this rank", false]);
});

it("Texas Tech's table follows the GPA, and lights the row the score stands on", () => {
  render(<Texas />);
  slide("tx-score-2", "1250");
  expect(document.getElementById("tx-score")).toHaveValue("1250");
  const lit = () => document.querySelector(".tx-ladder [data-there]");
  expect(lit()).toHaveTextContent("1200 to 1290You$4,000");
  expect(document.querySelector(".tx-award .st-total")).toHaveTextContent(
    "Texas Tech pays $4,000 a year"
  );
  fireEvent.click(screen.getByRole("radio", { name: "3.96 to 4.0" }));
  expect(lit()).toHaveTextContent("$6,000");
  expect(document.querySelector(".tx-award .st-next")).toHaveTextContent(
    "50 more points reach 1300, which pays $6,500 a year."
  );
  slide("tx-score-2", "1000");
  expect(lit()).toBeNull();
  expect(document.querySelector(".tx-award .st-total")).toHaveTextContent(
    "The table starts at 1100"
  );
});

it("the next score that opens a door goes to the plan-finder as the goal", () => {
  render(<Texas />);
  slide("tx-score", "1100");
  const plan = screen.getAllByRole("link", { name: "Get a study plan for 1240" })[0];
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1100", goal: "1240" });
});

it("every slider and choice on the page has its own name to answer to", () => {
  render(<Texas />);
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
