// @vitest-environment jsdom
// The college scores page does one job and leads into the funnel (founder, 2026-12-24): a score is measured, a
// goal is set, and both reach the plan-finder without going into the address.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { takeOver } from "@/lib/onboarding/from-page";
import CollegeList from "./CollegeList";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));

// 168 colleges are slow to search by role on a busy machine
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
