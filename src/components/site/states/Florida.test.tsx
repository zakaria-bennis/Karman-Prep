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

it("the universities follow the score, and the next award goes to the plan-finder as the goal", () => {
  render(<Florida />);
  type("1300");
  const list = screen.getByRole("list", { name: "Your score at Florida's universities" });
  // the day logo and the night one carry the same name, and the stylesheet shows one of them
  const uf = within(list)
    .getByRole("link", { name: /^University of Florida/ })
    .closest("li")!;
  expect(uf).toHaveTextContent("1420 to 1520120 points to go");
  // Florida International and the two below it: 1250, 1090, 1090, and South Florida's 1290
  expect(screen.getByText("1300 reaches the range at 4 of 7.")).toBeVisible();
  expect(list.querySelectorAll("[data-under]")).toHaveLength(4);
  const plan = screen.getByRole("link", { name: "Get your study plan" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1300", goal: "1330" });
});

it("the slider beside the universities moves the same score, and aims at the next one", () => {
  render(<Florida />);
  const slide = document.getElementById("st-slide")!;
  fireEvent.change(slide, { target: { value: "1110" } });
  expect(screen.getAllByLabelText("Your SAT score")[0]).toHaveValue("1110");
  const plan = screen.getByRole("link", { name: "Get a study plan for 1250" });
  plan.addEventListener("click", (e) => e.preventDefault());
  fireEvent.click(plan);
  expect(takeOver()).toEqual({ score: "1110", goal: "1250" });
  fireEvent.change(slide, { target: { value: "1600" } });
  expect(screen.getByText("1600 reaches the range at all 7.")).toBeVisible();
});
