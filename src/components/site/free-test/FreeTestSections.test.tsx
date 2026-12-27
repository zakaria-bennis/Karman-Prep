// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { BREAK_MINUTES, hours, TEST_MINUTES, TEST_QUESTIONS } from "@/lib/free-test/facts";
import { FREE_TEST } from "@/lib/marketing/free-test-copy";
import { FREE_PLAN, FREE_PRACTICE_TEST } from "@/lib/marketing/offer";
import { safeNext } from "@/lib/auth/portal-home";

vi.mock("@/lib/analytics/client", () => ({ track: vi.fn() }));
import { ROUTES } from "@/components/site/routes";
import FreeTestSections from "./FreeTestSections";
import { FIRST_TEST, FREE_TEST_SIGN_UP } from "./paths";

it("says what the offer says", () => {
  expect(TEST_QUESTIONS).toBe(FREE_PRACTICE_TEST.questionCount);
  expect(FREE_PRACTICE_TEST.durationLabel).toContain(hours(TEST_MINUTES));
  expect(BREAK_MINUTES).toBe(10);
  // "one full-length test" on the page
  expect(FREE_PLAN.fullLengthTests).toBe(1);
});

it("leads every button to an account first, then to the choice of test", () => {
  render(<FreeTestSections />);
  const links = screen.getAllByRole("link");
  const to = links.filter((a) => a.matches(".btn")).map((a) => a.getAttribute("href"));
  expect(to.length).toBeGreaterThan(0);
  // the one other link is a line of text, to the colleges a score is for
  expect(links.filter((a) => !a.matches(".btn")).map((a) => a.getAttribute("href"))).toEqual([
    ROUTES.collegeScores,
  ]);
  expect(new Set(to)).toEqual(new Set([FREE_TEST_SIGN_UP, FIRST_TEST]));
  const back = new URL(FREE_TEST_SIGN_UP, "https://karmanprep.com").searchParams.get(
    "redirect_url"
  );
  expect(safeNext(back)).toBe(FIRST_TEST);
});

it("has one main heading, and its sample report adds up", () => {
  const { container } = render(<FreeTestSections />);
  expect(container.querySelectorAll("h1")).toHaveLength(1);
  const of = [...container.querySelectorAll(".ftr-sec li")].map((li) =>
    Number(li.textContent!.match(/of (\d+)$/)![1])
  );
  // 90 of the 98 questions are scored
  expect(of.reduce((a, b) => a + b, 0)).toBe(90);
  const [rw, math] = [...container.querySelectorAll(".ftr-h b")].map((b) => Number(b.textContent));
  expect(String(rw + math)).toBe(container.querySelector(".ftr-total")!.textContent);
});

// he wants the button pressed first; signing up is met after it (founder, 2026-12-24)
it("never mentions an account before the button is pressed", () => {
  const { container } = render(<FreeTestSections />);
  expect(container.textContent).not.toMatch(/account|sign up|log in/i);
  expect(JSON.stringify(FREE_TEST.quiz)).not.toMatch(/account|sign up|log in/i);
});
