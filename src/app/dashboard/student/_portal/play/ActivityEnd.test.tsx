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
    { ok: true, skill: "Triangles" },
    { ok: false, skill: "Percentages" },
    { ok: true, skill: "Text structure", review: true },
  ],
  moves: [
    { skill: "Triangles", from: 1, to: 2 },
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
    "Triangles",
    "Percentages",
    "Text structureReview",
  ]);
  expect(rows.map((r) => r.querySelector(".sr-only")?.textContent)).toEqual([
    "Correct",
    "Missed",
    "Correct",
  ]);
});

it("plays every skill that moved in the pill, up or down, one press at a time once played", () => {
  show(daily);
  const said = within(screen.getByRole("list", { name: "Skills" })).getAllByRole("listitem");
  expect(said.map((s) => s.textContent)).toEqual([
    "Triangles: Learning to Understanding",
    "Percentages: Proficient to Understanding",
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
    title: "Triangles",
    right: 1,
    total: 2,
    answers: [{ ok: true }, { ok: false, rescued: true }],
    level: { skill: "Triangles", from: 1, to: 1 },
  };
  const rows = show(set).getAllByRole("listitem");
  expect(rows.map((r) => r.textContent)).toEqual(["1Correct", "2Put right"]);
  expect(screen.getByRole("list", { name: "Skills" }).textContent).toBe("Triangles: Learning");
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
