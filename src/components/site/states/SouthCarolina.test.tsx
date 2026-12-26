// @vitest-environment jsdom
// South Carolina's page turns a score, a GPA and a class rank into four years of money, and hands the next score
// that pays more to the plan-finder.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import SouthCarolina from "./SouthCarolina";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const slide = (value: string) =>
  fireEvent.change(document.getElementById("st-slide")!, { target: { value } });
const years = () => [...document.querySelectorAll(".sc-years li")].map((li) => li.textContent);

it("the four years follow the score, the grades, the rank and the major", () => {
  render(<SouthCarolina />);
  slide("1150");
  expect(screen.getByRole("heading", { name: "LIFE" })).toBeVisible();
  expect(years()).toEqual(["$5,000Year 1", "$5,000Year 2", "$5,000Year 3", "$5,000Year 4"]);
  fireEvent.click(screen.getByLabelText(/I plan to major/));
  expect(years()[1]).toBe("$7,500Year 2");
  slide("1250");
  fireEvent.click(screen.getByLabelText("3.5"));
  fireEvent.click(screen.getByLabelText("Top 6%"));
  expect(screen.getByRole("heading", { name: "Palmetto Fellows" })).toBeVisible();
  expect(document.querySelector(".st-total")).toHaveTextContent("Up to $36,700 over four years");
});

it("the next score that pays more goes to the plan-finder as the goal", () => {
  render(<SouthCarolina />);
  slide("1150");
  expect(screen.getByText("At 1400, you'd get Palmetto Fellows: up to $9,200 more.")).toBeVisible();
  const plan = screen.getByRole("link", { name: "Get a study plan for 1400" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1150", goal: "1400" });
});

it("the score at the top moves the same number everywhere", () => {
  render(<SouthCarolina />);
  fireEvent.change(screen.getAllByLabelText("Your SAT score")[0], { target: { value: "1300" } });
  expect(document.getElementById("st-slide")).toHaveValue("1300");
  const list = screen.getByRole("list", { name: /Your score at three/ });
  const clemson = within(list)
    .getByRole("link", { name: /^Clemson University/ })
    .closest("li")!;
  expect(clemson).toHaveTextContent("1250 to 1390In the range");
  expect(list).toHaveTextContent("1410 to 1500110 points to go");
});
