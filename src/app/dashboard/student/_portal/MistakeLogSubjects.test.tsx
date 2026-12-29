// @vitest-environment jsdom
// The Mistake Log's first view: the mistakes by subject, counted from every answer, and a review of one subject only.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Ledger } from "@/lib/portal/still-missed";
import type { RealSitting } from "./mistakeLogData";
import type { Student } from "./progressData";

vi.mock("server-only", () => ({}));
const play = vi.fn();
const portal = { planId: "pro", access: { questionsLeft: null }, today: { dailyDone: true } };
vi.mock("./MistakeLogMore", () => ({ useMistakeMore: () => ({ play, layer: null }) }));
vi.mock("./portalData", async (real) => ({
  ...(await real<typeof import("./portalData")>()),
  usePortalData: () => portal,
}));
import MistakeLog from "./MistakeLog";

const CIRCLES = "Circles and radians";
const PERCENT = "Percentages";
const sitting = (n: number, skill: string, questionId: string, right: boolean): RealSitting => ({
  id: `r:${n}`,
  day: n,
  mode: "daily",
  name: `Set ${n}`,
  at: 0,
  asked: [
    {
      id: `r:${n}:0`,
      questionId,
      skill,
      right,
      seconds: 60,
      picked: 0,
      sample: { prompt: "", choices: [], answer: 0, why: "" },
      bookmarked: false,
      flagged: false,
    },
  ],
});
const left = (skill: string, ...ids: string[]) =>
  ids.map((id) => ({ id, skill, modes: ["daily" as const] }));
const show = (mistakes: Ledger, ...sittings: RealSitting[]) =>
  render(
    <MistakeLog
      rail
      student={
        { days: 9, exams: [], now: 0, testIn: null, label: "", sittings, mistakes } as Student
      }
      flags={false}
      onSkill={() => undefined}
      onTrail={() => undefined}
    />
  );
const press = (name: string | RegExp) =>
  act(async () => void fireEvent.click(screen.getByRole("button", { name })));

afterEach(cleanup);
beforeEach(() => {
  play.mockClear();
  portal.access = { questionsLeft: null };
});

it("opens on the eight subjects, each with what is left and what is fixed", () => {
  show({
    left: [...left(CIRCLES, "a", "b"), ...left(PERCENT, "c")],
    fixed: [{ skill: CIRCLES, modes: ["daily"], n: 4 }],
    gone: [],
  });
  expect(screen.getAllByRole("button", { name: /to fix, \d+ fixed$/ })).toHaveLength(8);
  expect(
    screen.getByRole("button", { name: "Geometry and Trigonometry, 2 to fix, 4 fixed" })
  ).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Math 3" })).toBeTruthy();
  // nothing is open, and a subject with nothing left does not open
  expect(screen.queryByText(CIRCLES)).toBeNull();
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Algebra, 0 to fix, 0 fixed" }).disabled
  ).toBe(true);
  // the menus belong to the two lists
  expect(screen.queryByRole("button", { name: "All activities" })).toBeNull();
});

it("fixes only one subject's mistakes, ten at a time", async () => {
  const ids = Array.from({ length: 12 }, (_, n) => `q${n}`);
  show({ left: [...left(PERCENT, "p"), ...left(CIRCLES, ...ids)], fixed: [], gone: [] });
  await press(/^Geometry and Trigonometry/);
  await press("Fix only these: Geometry and Trigonometry");
  expect(play.mock.calls[0][0]).toEqual({ kind: "review", questionIds: ids.slice(0, 10) });
  await press(/^Fix 10 mistakes/);
  expect(play.mock.calls[1][0].questionIds[0]).toBe("p");
});

it("a skill opens its mistakes, each once, those left first", async () => {
  show(
    { left: left(CIRCLES, "a"), fixed: [{ skill: CIRCLES, modes: ["daily"], n: 1 }], gone: [] },
    sitting(9, CIRCLES, "b", true),
    sitting(8, CIRCLES, "b", false),
    sitting(7, CIRCLES, "a", false),
    sitting(6, CIRCLES, "a", false),
    sitting(5, PERCENT, "z", true)
  );
  await press(/^Geometry and Trigonometry/);
  await press(`${CIRCLES}, 1 to fix`);
  expect(screen.getAllByRole("listitem").map((x) => /Set \d/.exec(x.textContent!)?.[0])).toEqual([
    "Set 7",
    "Set 8",
  ]);
  expect(screen.getByText("Fixed")).toBeTruthy();
});

it("offers no review once Free's questions are used up", async () => {
  portal.access = { questionsLeft: 0 } as never;
  show({ left: left(CIRCLES, "a"), fixed: [], gone: [] });
  await press(/^Geometry and Trigonometry/);
  expect(screen.queryByRole("button", { name: /^Fix/ })).toBeNull();
});
