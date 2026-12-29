// @vitest-environment jsdom
// What an ending says (founder, 2026-12-23): each row names its skill, never "Correct" or "Missed"; each
// skill that moved plays in the pill; a set, all on one skill, shows its circles alone.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ActivityEnd } from "./ActivityEnd";
import type { EndView } from "./end-view";

vi.mock("server-only", () => ({}));
vi.mock("@/components/portal/fonts", () => ({ portalFontVars: "" }));
vi.mock("@/components/learn/quiz-shell/QuizWorld", () => ({ QuizWorld: () => null }));
vi.mock("../HomeworkBuddy", () => ({ Buddy: () => null }));
vi.mock("@/lib/painting/motion", async (real) => ({
  ...(await real<typeof import("@/lib/painting/motion")>()),
  prefersStill: () => true,
}));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const base = {
  coins: 0,
  coinLines: [],
  wallet: 0,
  multiplier: 1,
} satisfies Partial<EndView>;
const daily: EndView = {
  ...base,
  activity: "daily",
  title: "Daily 10",
  right: 2,
  total: 3,
  answers: [
    { ok: true, skill: "Similar and congruent triangles" },
    { ok: false, skill: "Percentages" },
    { ok: true, skill: "Text structure", review: true },
  ],
  moves: [
    { skill: "Similar and congruent triangles", from: 1, to: 2 },
    { skill: "Percentages", from: 3, to: 2 },
  ],
  streak: { days: 6 },
};
const show = (view: EndView) => {
  render(<ActivityEnd view={view} actions={{ done: vi.fn() }} />);
  act(() => void vi.advanceTimersByTime(1000));
  return within(screen.getByRole("region", { name: "Answers" }));
};

it("names each answer's skill, and says how it went only to a screen reader", () => {
  const rows = show(daily).getAllByRole("listitem");
  expect(rows.map((r) => r.querySelector("b")?.textContent)).toEqual([
    "Similar and congruent triangles",
    "Percentages",
    "Text structureReview",
  ]);
  expect(rows.map((r) => r.querySelector(".sr-only")?.textContent)).toEqual([
    "Correct",
    "Missed",
    "Correct",
  ]);
});

it("shows the day a question was missed beside today, only where it was missed the last time", () => {
  vi.setSystemTime(new Date(2026, 11, 25, 12));
  const missedAt = new Date(2026, 11, 9, 12).toISOString();
  const rows = show({
    ...daily,
    answers: [
      { ok: true, skill: "Similar and congruent triangles", missedAt },
      { ok: false, skill: "Percentages", missedAt },
      { ok: true, skill: "Text structure" },
      { ok: false, skill: "Central ideas" },
    ],
  }).getAllByRole("listitem");
  const marks = rows.map((r) => r.querySelector("[data-then-now]"));
  expect(marks.map((m) => m?.textContent)).toEqual([
    "Dec 9Today",
    "Dec 9Today",
    undefined,
    undefined,
  ]);
  const drawn = (m: Element | null) =>
    [...m!.querySelectorAll("path")].map((d) => d.getAttribute("d"));
  const [miss, right] = drawn(marks[0]);
  expect(right).not.toBe(miss);
  expect(drawn(marks[1])).toEqual([miss, miss]);
  // the plain mark stays only where there is nothing to show
  expect(rows.map((r) => r.querySelectorAll(":scope > svg").length)).toEqual([0, 0, 1, 1]);
  expect(rows[0].querySelector(".sr-only")?.textContent).toBe(
    "Correct, missed the last time: Dec 9"
  );
});

it("plays every skill that moved in the pill, up or down, one press at a time once played", () => {
  show(daily);
  const said = within(screen.getByRole("list", { name: "Skills" })).getAllByRole("listitem");
  expect(said.map((s) => s.textContent)).toEqual([
    "Similar and congruent triangles: Bronze to Silver",
    "Percentages: Gold to Silver",
  ]);
  const pill = screen.getByRole("button", { name: "Next skill" });
  expect(pill.getAttribute("data-way")).toBe("up");
  // one part of the line at its foot for each skill, the first of them filled
  const full = () =>
    ([...pill.lastElementChild!.children] as HTMLElement[]).map(
      (i) => !!i.dataset.full || !!i.dataset.now
    );
  expect(full()).toEqual([true, false]);
  fireEvent.click(pill);
  expect(screen.getByRole("button", { name: "Next skill" }).textContent).toContain("Percentages");
  expect(full()).toEqual([true, true]);
  expect(screen.getByText("6 day streak")).toBeTruthy();
});

it("shows a set's circles alone, its skill and level in the pill", () => {
  const set: EndView = {
    ...base,
    activity: "set",
    title: "Similar and congruent triangles",
    right: 1,
    total: 2,
    answers: [{ ok: true }, { ok: false, rescued: true }],
    level: { skill: "Similar and congruent triangles", from: 1, to: 1 },
  };
  const rows = show(set).getAllByRole("listitem");
  expect(rows.map((r) => r.textContent)).toEqual(["1Correct", "2Put right"]);
  expect(screen.getByRole("list", { name: "Skills" }).textContent).toBe(
    "Similar and congruent triangles: Bronze"
  );
  expect(screen.queryByRole("button", { name: "Next skill" })).toBeNull();
});

it("puts the result's word on the card's right corner, and now and then on its left", () => {
  const roll = vi.spyOn(Math, "random").mockReturnValue(0.2);
  show(daily);
  const word = () => screen.getByRole("heading", { name: "Getting there" });
  expect(word().dataset.corner).toBe("right");
  cleanup();
  roll.mockReturnValue(0.9);
  show(daily);
  expect(word().dataset.corner).toBe("left");
  roll.mockRestore();
});

it("opens a mistake set's question from its row, and no other ending's", () => {
  const onOpen = vi.fn();
  render(<ActivityEnd view={daily} actions={{ done: vi.fn() }} onOpen={onOpen} />);
  act(() => void vi.advanceTimersByTime(1000));
  fireEvent.click(screen.getByRole("button", { name: "Question 2: see the explanation" }));
  expect(onOpen).toHaveBeenCalledWith(1);
  cleanup();
  show(daily);
  expect(screen.queryByRole("button", { name: /see the explanation/ })).toBeNull();
});

it("says what the skills tried for the first time paid, the multiplier in, and nothing without any", () => {
  const coinLines = [
    { label: "6 right answers", coins: 45 },
    { label: "First try in 10 skills", coins: 250 },
  ];
  show({ ...daily, coins: 325, multiplier: 1.1, coinLines });
  expect(screen.getByText("First try in 10 skills").textContent).toBe(
    "First try in 10 skills +275"
  );
  cleanup();
  show({ ...daily, coins: 45, coinLines: coinLines.slice(0, 1) });
  expect(screen.queryByText(/First try/)).toBeNull();
});
