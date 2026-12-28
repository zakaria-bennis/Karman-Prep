// @vitest-environment jsdom
// Louisiana's page stands the visitor's flag on the TOPS step their score and core GPA reach, takes a semester off a
// late score, says what two universities add, and hands the next score to the plan-finder.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Louisiana from "./Louisiana";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const steps = () =>
  [...screen.getByRole("list", { name: "The step your score stands on" }).children].map((li) => [
    li.querySelector("a")!.textContent,
    li.querySelector(":scope > b")!.textContent,
    li.querySelector("em")?.textContent ?? "",
    li.hasAttribute("data-there"),
  ]);
const gets = () => document.querySelector(".la-tops .st-gets")!;

it("with a 3.25 core GPA, a 1200 stands on Performance, and Honors asks for more than points", () => {
  render(<Louisiana />);
  slide("la-score", "1200");
  expect(steps()).toEqual([
    ["Excellence", "SAT 1400", "200 points to go, and a higher core GPA", false],
    ["Honors", "SAT 1260", "60 points to go, and a higher core GPA", false],
    ["Performance", "SAT 1130", "", true],
    ["Opportunity", "SAT 1030", "", false],
    ["Tech", "SAT 920", "", false],
  ]);
  expect(gets().querySelector(".st-total")).toHaveTextContent("You stand on TOPS Performance");
  expect(gets()).toHaveTextContent("The next step, Honors, asks for 1260 and a 3.5 core GPA.");
  expect(document.querySelectorAll(".la-flag")).toHaveLength(1);
});

it("with a 3.5, the next step is points away, in outline", () => {
  render(<Louisiana />);
  slide("la-score", "1200");
  fireEvent.click(screen.getByRole("radio", { name: "3.5 or more" }));
  expect(gets().querySelector(".st-next")).toHaveTextContent(
    "60 more points reach Honors, at 1260."
  );
  expect(document.querySelector(".la-stairs [data-next] a")).toHaveTextContent("Honors");
  slide("la-score", "1390");
  expect(gets().querySelector(".la-unsure")).toHaveTextContent("1390 for Excellence");
  slide("la-score", "1400");
  expect(gets()).toHaveTextContent("That is the highest TOPS award.");
  expect(gets().querySelector(".la-unsure")).toBeNull();
});

it("a score in May or June takes one of the eight semesters", () => {
  render(<Louisiana />);
  slide("la-score", "1200");
  const terms = () => document.querySelector(".la-terms")!;
  expect(terms()).toHaveTextContent("Paid for 8 of 8 full-time semesters.");
  expect(terms().querySelectorAll("i[data-off]")).toHaveLength(0);
  fireEvent.click(screen.getByRole("radio", { name: "In May or June" }));
  expect(terms()).toHaveTextContent("Paid for 7 of 8 full-time semesters.");
  expect(terms().querySelectorAll("i")).toHaveLength(8);
  expect(terms().querySelectorAll("i[data-off]")).toHaveLength(1);
});

it("under 920, or under a 2.5, the flag stands on the ground", () => {
  render(<Louisiana />);
  slide("la-score", "900");
  expect(gets().querySelector(".st-total")).toHaveTextContent("No TOPS award yet");
  expect(document.querySelector(".la-ground .la-flag")).not.toBeNull();
  expect(gets().querySelector(".st-next")).toHaveTextContent("20 more points reach Tech, at 920.");
  expect(document.querySelector(".la-terms")).toBeNull();
  slide("la-score", "1500");
  fireEvent.click(screen.getByRole("radio", { name: "Under 2.5" }));
  expect(gets()).toHaveTextContent("Every TOPS award asks for a 2.5 core GPA or more.");
  expect(document.querySelector(".la-ground .la-flag")).not.toBeNull();
});

it("says what the same score adds at Louisiana Tech and UL Lafayette, and where it stands at LSU", () => {
  render(<Louisiana />);
  slide("la-score-2", "1270");
  expect(document.getElementById("la-score")).toHaveValue("1270");
  const rows = () =>
    [
      ...screen.getByRole("list", { name: "What the same score adds at two universities" })
        .children,
    ].map((li) => [...li.children].map((el) => el.textContent));
  expect(rows()).toEqual([
    [
      "Louisiana Tech",
      "$4,000 a year",
      "Outstanding Student award, 1260 to 1320",
      "60 more points reach 1330, which pays $5,000 a year.",
    ],
    [
      "UL Lafayette",
      "$1,250 a semester",
      "Cypress award, 1130 to 1290",
      "30 more points reach 1300, which pays $2,000 a semester and $1,000 a semester toward housing.",
    ],
    [
      "LSU",
      "1170 to 1350",
      "The middle half of its admitted students who sent a score",
      "In the range",
    ],
  ]);
  fireEvent.click(screen.getByRole("radio", { name: "Under 3.0" }));
  expect(rows()[0].slice(1, 3)).toEqual(["$0 a year", "Its awards ask for a 3.0 GPA"]);
  expect(rows()[1].slice(1, 3)).toEqual(["$0 a semester", "Its awards ask for a 3.0 GPA"]);
});

it("the next step's score goes to the plan-finder as the goal", () => {
  render(<Louisiana />);
  slide("la-score", "1190");
  fireEvent.click(screen.getByRole("radio", { name: "3.5 or more" }));
  const plan = screen.getAllByRole("link", { name: "Get a study plan for 1260" })[0];
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1190", goal: "1260" });
});

it("opens with the date, and every slider and choice has its own name to answer to", () => {
  render(<Louisiana />);
  expect(document.querySelector(".la-clock")).toHaveTextContent("March 6 is the last SAT");
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
