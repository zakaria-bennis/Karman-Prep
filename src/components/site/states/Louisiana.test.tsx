// @vitest-environment jsdom
// Louisiana's page counts a TOPS award in pelicans, one for each payment, and hands the next score to the
// plan-finder.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Louisiana from "./Louisiana";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const score = (value: string) =>
  fireEvent.change(document.getElementById("st-slide")!, { target: { value } });
const birds = () => [
  document.querySelectorAll(".la-line svg:not([data-lost])").length,
  document.querySelectorAll(".la-line svg[data-lost]").length,
];
const total = () => document.querySelector(".la-tops .st-total")!.textContent;

it("a score from May or June leaves the last place in the line empty", () => {
  render(<Louisiana />);
  score("1260");
  expect(birds()).toEqual([8, 0]);
  expect(total()).toContain("$33,052 over four years");
  fireEvent.click(screen.getByRole("radio", { name: "In May or June" }));
  expect(birds()).toEqual([7, 1]);
  expect(total()).toContain("$28,920 over four years");
  // Louisiana Tech pays by the quarter
  fireEvent.click(screen.getByRole("radio", { name: "Louisiana Tech" }));
  expect(birds()).toEqual([10, 2]);
});

it("no award, no birds; and the grades can hold a high score back", () => {
  render(<Louisiana />);
  score("1000");
  expect(birds()).toEqual([0, 8]);
  score("1500");
  fireEvent.click(screen.getByRole("radio", { name: "2.5 to 3.24" }));
  const pays = document.querySelector<HTMLElement>(".la-tops")!;
  expect(within(pays).getByRole("heading", { name: "TOPS Opportunity" })).toBeInTheDocument();
  expect(pays).toHaveTextContent("The next award asks for a 3.25 GPA.");
});

it("the next score goes to the plan-finder as the goal", () => {
  render(<Louisiana />);
  score("1000");
  const [plan] = screen.getAllByRole("link", { name: "Get a study plan for 1030" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1000", goal: "1030" });
});

it("every slider on the page has its own name to answer to", () => {
  render(<Louisiana />);
  const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
  expect(new Set(ids).size).toBe(ids.length);
});
