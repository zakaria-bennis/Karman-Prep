// @vitest-environment jsdom
// West Virginia's page turns a score and a GPA into one year's bill at WVU, and hands the next score that pays more
// to the plan-finder.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import WestVirginia from "./WestVirginia";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (value: string) =>
  fireEvent.change(document.getElementById("st-slide")!, { target: { value } });
const lines = () => [...document.querySelectorAll(".wv-lines dd")].map((dd) => dd.textContent);

it("the bill follows the score and the grades", () => {
  render(<WestVirginia />);
  slide("1000");
  fireEvent.click(screen.getByLabelText("3.0"));
  expect(lines()).toEqual(["$0", "$2,500", "At least $10,200"]);
  slide("1080");
  expect(lines()).toEqual(["$5,500", "$2,500", "At least $4,700"]);
  slide("1360");
  fireEvent.click(screen.getByLabelText("3.8+"));
  expect(lines()).toEqual(["$5,500", "$6,000", "At least $1,200"]);
});

it("the next score that pays more goes to the plan-finder as the goal", () => {
  render(<WestVirginia />);
  slide("1150");
  expect(screen.getByText("At 1360, you'd get $1,500 more a year.")).toBeVisible();
  const plan = screen.getByRole("link", { name: "Get a study plan for 1360" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1150", goal: "1360" });
});

it("the score at the top moves the four scores and how far each one is", () => {
  render(<WestVirginia />);
  fireEvent.change(screen.getAllByLabelText("Your SAT score")[0], { target: { value: "1200" } });
  const list = screen.getByRole("list", { name: "What opens at each score" });
  const steps = [...list.children].map((li) => li.lastElementChild!.textContent);
  expect(steps).toEqual([
    "You have the score",
    "You have the score",
    "30 points to go",
    "160 points to go",
  ]);
  expect(within(list).getAllByRole("link", { name: /West Virginia University/ })).toHaveLength(3);
});
