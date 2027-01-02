// @vitest-environment jsdom
// The Mistake Log as the founder approved it (2026-12-28): the mistake set on top, one bar, and clean rows whose
// questions show only in a Preview, which never says which choice is right.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Ledger } from "@/lib/portal/still-missed";
import type { RealSitting } from "./mistakeLogData";
import type { Student } from "./progressData";

vi.mock("server-only", () => ({}));
const play = vi.fn();
const portal = { planId: "pro", access: { questionsLeft: null }, today: { dailyDone: false } };
vi.mock("./MistakeLogMore", () => ({ useMistakeMore: () => ({ play, layer: null }) }));
vi.mock("./portalData", async (real) => ({
  ...(await real<typeof import("./portalData")>()),
  usePortalData: () => portal,
}));
const askUpgrade = vi.fn();
vi.mock("./upgradeStore", () => ({ askUpgrade: (why: string) => askUpgrade(why) }));
vi.mock("./keepFocus", async (real) => ({
  ...(await real<typeof import("./keepFocus")>()),
  usesKeys: () => true,
}));
import MistakeLog from "./MistakeLog";

const CIRCLES = "Circles and radians";
const PERCENT = "Percentages";
const sitting = (
  day: number,
  skill: string,
  questionId: string,
  right = false,
  more: Partial<RealSitting> = {}
): RealSitting => ({
  id: `r:${day}:${questionId}`,
  day,
  mode: "daily",
  name: "Daily 10",
  at: 0,
  asked: [
    {
      id: `r:${day}:${questionId}:0`,
      questionId,
      skill,
      right,
      seconds: 60,
      picked: 1,
      sample: {
        prompt: `Words of ${questionId}`,
        choices: ["7", "8", "9", "11"],
        answer: 2,
        why: "",
      },
      bookmarked: false,
      flagged: false,
    },
  ],
  ...more,
});
const show = (sittings: RealSitting[], mistakes?: Ledger, rail = true) =>
  render(
    <MistakeLog
      rail={rail}
      student={
        { days: 200, exams: [], now: 0, testIn: null, label: "", sittings, mistakes } as Student
      }
      flags={false}
      onSkill={() => undefined}
      onTrail={() => undefined}
    />
  );
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const rows = () =>
  screen.queryAllByRole("listitem").map((li) => li.querySelector("b")!.textContent);
const set = () => within(screen.getByRole("region", { name: "Mistake set" }));
const START = /^Start the mistake set/;

afterEach(() => {
  cleanup();
  // what was open is a step in the browser's history, and the next log would open on it
  window.history.replaceState(null, "");
});
beforeEach(() => {
  play.mockClear();
  portal.today.dailyDone = false;
  portal.access = { questionsLeft: null };
});

it("starts a set the server chooses, whatever the bar says", async () => {
  show([sitting(200, CIRCLES, "a"), sitting(199, PERCENT, "b")]);
  expect(set().getByText("2 mistakes, shuffled")).toBeTruthy();
  await press("All subjects");
  fireEvent.click(screen.getByRole("checkbox", { name: "Algebra" }));
  await press(START);
  expect(play.mock.calls[0][0]).toEqual({ kind: "review" });
});

it("says they are from earlier days only when they are, and counts every one there is", () => {
  const left = Array.from({ length: 1115 }, (_, n) => ({
    id: `x${n}`,
    skill: CIRCLES,
    modes: ["daily" as const],
  }));
  show([sitting(200, PERCENT, "x0")], { left, fixed: [], gone: [] });
  expect(set().getByText("10 mistakes from earlier days, shuffled")).toBeTruthy();
  cleanup();
  show([sitting(200, PERCENT, "a")]);
  expect(set().getByText("The one mistake you have so far")).toBeTruthy();
});

it("lists a question once, by its skill and domain, never by its words", () => {
  show([sitting(200, CIRCLES, "a"), sitting(198, CIRCLES, "a"), sitting(197, PERCENT, "b")]);
  expect(rows()).toEqual([CIRCLES, PERCENT]);
  expect(screen.getByText("Geometry and Trigonometry")).toBeTruthy();
  expect(screen.queryByText(/Words of/)).toBeNull();
});

it("looks back as far as the switch says, and opens on the nearest time that holds something", async () => {
  show([sitting(160, CIRCLES, "a"), sitting(20, PERCENT, "b")]);
  expect(screen.getByRole("button", { name: "3 months", pressed: true })).toBeTruthy();
  expect(rows()).toEqual([CIRCLES]);
  await press("Day");
  expect(screen.getByRole("heading", { name: "No mistakes today" })).toBeTruthy();
  await press("See 3 months");
  expect(rows()).toEqual([CIRCLES]);
  await press("Year");
  expect(rows()).toEqual([CIRCLES, PERCENT]);
});

it("shows the fixed, those missed twice, and one subject or activity", async () => {
  show([
    sitting(200, "Linear functions", "f", true),
    sitting(200, CIRCLES, "a"),
    sitting(199, CIRCLES, "a"),
    sitting(199, PERCENT, "b", false, { mode: "trial", name: "Time trial" }),
    sitting(198, "Linear functions", "f"),
  ]);
  const what = async (from: string, to: string) => {
    await press(from);
    await press(to);
  };
  expect(rows()).toEqual([CIRCLES, PERCENT]);
  await what("To fix", "Missed twice");
  expect(rows()).toEqual([CIRCLES]);
  await what("Missed twice", "Fixed");
  expect(rows()).toHaveLength(1);
  await what("Fixed", "To fix");
  await press("All activities");
  fireEvent.click(screen.getByRole("checkbox", { name: "Time trials" }));
  expect(rows()).toEqual([PERCENT]);
});

it("a phone's one filter button holds the same choices", async () => {
  show([sitting(200, CIRCLES, "a"), sitting(199, PERCENT, "b")], undefined, false);
  await press("Filter");
  fireEvent.click(screen.getByRole("checkbox", { name: "Geometry and Trigonometry" }));
  expect(rows()).toEqual([CIRCLES]);
  expect(screen.getByRole("button", { name: "Filter, on" })).toBeTruthy();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("checkbox", { name: "Algebra" })).toBeNull();
});

it("a tap on Preview shows the question and its choices, not the answer; another closes it", async () => {
  show([sitting(200, CIRCLES, "a")]);
  await press(new RegExp(`^Preview, ${CIRCLES}, question \\d+$`));
  const panel = screen.getByRole("group", { name: `Preview of ${CIRCLES}` });
  expect(panel.textContent).toBe("Words of aA7B8C9D11");
  expect(panel.querySelector("[data-is], [data-right], [data-correct]")).toBeNull();
  await press(new RegExp(`^Preview, ${CIRCLES}, question \\d+$`));
  expect(screen.queryByRole("group", { name: /^Preview of/ })).toBeNull();
  await press(new RegExp(`^Preview, ${CIRCLES}, question \\d+$`));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("group", { name: /^Preview of/ })).toBeNull();
});

it("a new student has the Daily 10 to start, and no empty bar", async () => {
  show([]);
  expect(set().getByRole("heading", { name: "Nothing to fix" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Week" })).toBeNull();
  await press("Start Daily 10");
  expect(play.mock.calls[0][0]).toEqual({ kind: "daily" });
});

it("offers no Daily 10 once today's is done; with Free's questions used up, Start says Upgrade", async () => {
  portal.today.dailyDone = true;
  show([sitting(200, CIRCLES, "a", true)]);
  expect(screen.queryByRole("button", { name: /^Start/ })).toBeNull();
  cleanup();
  portal.today.dailyDone = false;
  portal.access = { questionsLeft: 0 } as never;
  show([sitting(200, CIRCLES, "a")]);
  await press("Upgrade for the mistake set");
  expect(askUpgrade).toHaveBeenCalledWith("questions");
  expect(play).not.toHaveBeenCalled();
});

it("a set begun can be finished with Free's questions used up", async () => {
  portal.access = { questionsLeft: 0 } as never;
  (portal as { begun?: unknown }).begun = {
    "review:log": { answered: 1, total: 1, finishes: true },
  };
  show([sitting(200, CIRCLES, "a")]);
  await press("Keep going with the mistake set");
  expect(play.mock.calls[0][0]).toEqual({ kind: "review" });
  (portal as { begun?: unknown }).begun = undefined;
});

it("promises no number when Free may not have room for the whole set", () => {
  portal.access = { questionsLeft: 1 } as never;
  show([sitting(200, CIRCLES, "a"), sitting(199, PERCENT, "b"), sitting(198, PERCENT, "c")]);
  expect(screen.getByText("Your mistakes, shuffled")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Start the mistake set" })).toBeTruthy();
});

it("empty bookmarks open the last sitting's questions", async () => {
  show([sitting(200, CIRCLES, "a", false, { mode: "exam", name: "Full-length exam 1" })]);
  await press("To fix");
  await press("Bookmarks");
  await press("Bookmark one from your last exam");
  expect(screen.getByText("Question 1")).toBeTruthy();
});

it("a key's first press on Preview leaves it open", async () => {
  // jsdom never matches :focus-visible by itself
  const matches = vi.spyOn(HTMLElement.prototype, "matches").mockImplementation(function (
    this: HTMLElement,
    by: string
  ) {
    return by === ":focus-visible" || Element.prototype.matches.call(this, by);
  });
  show([sitting(200, CIRCLES, "a")]);
  const preview = screen.getByRole("button", { name: /^Preview, / });
  act(() => preview.focus());
  expect(preview.getAttribute("aria-expanded")).toBe("true");
  await press(/^Preview, /);
  expect(preview.getAttribute("aria-expanded")).toBe("true");
  await press(/^Preview, /);
  expect(preview.getAttribute("aria-expanded")).toBe("false");
  matches.mockRestore();
});

it("by key: into the mistake it opened, on the arrow it pressed, and back to a menu's button", async () => {
  show([
    sitting(200, CIRCLES, "a"),
    sitting(199, PERCENT, "b"),
    sitting(198, "Linear functions", "c"),
  ]);
  await act(async () => void fireEvent.click(screen.getByText(CIRCLES)));
  const inPane = () => {
    const at = document.activeElement!;
    return at.getAttribute("role") === "group" && !!at.closest("section");
  };
  expect(inPane()).toBe(true);
  expect(document.activeElement!.textContent).toContain(CIRCLES);
  await press("Question after");
  expect(screen.getByRole("button", { name: "Question after" })).toHaveFocus();
  // the last one: that arrow cannot be pressed any more
  await press("Question after");
  expect(inPane()).toBe(true);
  expect(document.activeElement!.textContent).toContain("Linear functions");
  await press("To fix");
  await press("Missed twice");
  expect(screen.getByRole("button", { name: "Missed twice" })).toHaveFocus();
});
