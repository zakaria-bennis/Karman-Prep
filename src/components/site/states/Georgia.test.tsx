// @vitest-environment jsdom
// Georgia's page adds a GPA and a score into the Freshman Index, turns it round into the score each university
// takes, and hands the next one to the plan-finder.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Georgia from "./Georgia";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (id: string, value: string) =>
  fireEvent.change(document.getElementById(id)!, { target: { value } });
const parts = () => [...document.querySelectorAll(".ga-parts dd")].map((dd) => dd.textContent);
const rows = () =>
  [...screen.getByRole("list", { name: "The score you need with your GPA" }).children].map((li) => [
    li.querySelector("b")!.textContent,
    li.lastElementChild!.textContent,
  ]);

it("the index is the two parts the bar shows", () => {
  render(<Georgia />);
  slide("ga-score", "920");
  slide("ga-gpa", "2.9");
  expect(parts()).toEqual(["1,450", "901"]);
  expect(document.querySelector(".ga-index .st-total")).toHaveTextContent(
    "Your Freshman Index 2,351"
  );
  // it passes Georgia Southern's mark and Kennesaw State's
  expect(document.querySelectorAll(".ga-bar [data-there]")).toHaveLength(2);
});

it("the GPA, set in either place, moves the score each university takes", () => {
  render(<Georgia />);
  slide("ga-score", "1000");
  slide("ga-gpa-2", "2.75");
  expect(document.getElementById("ga-gpa")).toHaveValue("2.75");
  expect(rows()).toEqual([
    ["920", "You have the score"],
    ["", "Asks for a GPA of 3.0"],
    ["1140", "140 points to go"],
    ["", "Asks for a GPA of 3.0"],
  ]);
});

it("the next score goes to the plan-finder as the goal", () => {
  render(<Georgia />);
  slide("ga-score", "1000");
  const [plan] = screen.getAllByRole("link", { name: "Get a study plan for 1020" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1000", goal: "1020" });
});

it("every slider on the page has its own name to answer to", () => {
  render(<Georgia />);
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
