// @vitest-environment jsdom
// Florida's page measures a score against the class the visitor picks, and hands the next score to the
// plan-finder.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import Florida from "./Florida";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(cleanup);

const type = (value: string) =>
  fireEvent.change(screen.getAllByLabelText("Your SAT score")[0], { target: { value } });

it("a score that reaches an award for one class can miss it for the next", () => {
  render(<Florida />);
  type("1190");
  expect(screen.getByText(/1190 meets the score for Medallion Scholars/)).toBeVisible();
  fireEvent.click(screen.getByLabelText("2028"));
  expect(screen.getByText(/You're 10 points from Medallion Scholars, at 1200/)).toBeVisible();
  fireEvent.click(screen.getByLabelText("2027"));
});

it("the chart follows the score, and the next award goes to the plan-finder as the goal", () => {
  render(<Florida />);
  type("1300");
  const chart = screen.getByRole("list", { name: "Your score at Florida's universities" });
  const uf = within(chart).getByRole("link", { name: "University of Florida" }).closest("li")!;
  expect(uf).toHaveTextContent("1420 to 1520120 points to go");
  const plan = screen.getByRole("link", { name: "Get your study plan" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1300", goal: "1330" });
});
