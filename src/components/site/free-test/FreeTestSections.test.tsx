// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { BREAK_MINUTES, hours, TEST_MINUTES, TEST_QUESTIONS } from "@/lib/free-test/facts";
import { FREE_PLAN, FREE_PRACTICE_TEST } from "@/lib/marketing/offer";
import { safeNext } from "@/lib/auth/portal-home";

import { ROUTES } from "@/components/site/routes";
import FreeTestSections from "./FreeTestSections";
import { firstTest, signUpFor, TESTS } from "./paths";

it("says what the offer says", () => {
  expect(TEST_QUESTIONS).toBe(FREE_PRACTICE_TEST.questionCount);
  expect(FREE_PRACTICE_TEST.durationLabel).toContain(hours(TEST_MINUTES));
  expect(BREAK_MINUTES).toBe(10);
  // "one full-length test" on the page
  expect(FREE_PLAN.fullLengthTests).toBe(1);
});

it("offers the practice test first and the level check beside it, each through an account to its own test", () => {
  const { container } = render(<FreeTestSections />);
  const cards = [...container.querySelectorAll("#top article")];
  expect(cards.map((c) => c.querySelector("h2")!.textContent)).toEqual([
    "SAT practice test",
    "Level check",
  ]);
  cards.forEach((card, i) => {
    const test = TESTS[i];
    const to = [...card.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(to).toEqual([signUpFor(test), firstTest(test)]);
    const back = new URL(to[0]!, "https://karmanprep.com").searchParams.get("redirect_url");
    expect(safeNext(back)).toBe(firstTest(test));
  });
});

it("leads the page's other buttons to the practice test; the one other link is to the colleges", () => {
  render(<FreeTestSections />);
  const links = screen.getAllByRole("link").filter((a) => !a.closest("#top"));
  const to = (all: HTMLElement[]) => new Set(all.map((a) => a.getAttribute("href")));
  expect(to(links.filter((a) => a.matches(".btn")))).toEqual(
    new Set([signUpFor("full"), firstTest("full")])
  );
  expect(to(links.filter((a) => !a.matches(".btn")))).toEqual(new Set([ROUTES.collegeScores]));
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
});
