// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
import MistakeLog from "./MistakeLog";

afterEach(cleanup);
beforeEach(() => {
  play.mockClear();
  portal.today.dailyDone = false;
  portal.access = { questionsLeft: null };
});

const one = (right: boolean, mode: RealSitting["mode"] = "daily"): RealSitting => ({
  id: "r:1",
  day: 1,
  mode,
  name: "Daily 10",
  at: 0,
  asked: [
    {
      id: "r:1:0",
      questionId: "q",
      skill: "Circles and radians",
      right,
      seconds: 60,
      picked: 0,
      sample: { prompt: "", choices: [], answer: 0, why: "" },
      bookmarked: false,
      flagged: false,
    },
  ],
});
const log = (rail: boolean, ...sittings: RealSitting[]) =>
  render(
    <MistakeLog
      rail={rail}
      student={{ days: 2, exams: [], now: 0, testIn: null, label: "", sittings } as Student}
      flags={false}
      onSkill={() => undefined}
      onTrail={() => undefined}
    />
  );
const daily = () => screen.queryAllByRole("button", { name: "Start Daily 10" });
const lens = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it.each([true, false])("a new student's log starts the Daily 10, once (computer: %s)", (rail) => {
  log(rail);
  for (const name of ["Sessions", "Missed", "Bookmarks"]) {
    lens(name);
    expect(daily()).toHaveLength(1);
  }
  fireEvent.click(daily()[0]);
  expect(play.mock.calls[0][0]).toEqual({ kind: "daily" });
});

it("does not offer today's Daily 10 again, nor questions Free has used up", () => {
  portal.today.dailyDone = true;
  log(true, one(true));
  lens("Missed");
  expect(screen.getByText("No mistakes yet")).toBeTruthy();
  expect(daily()).toHaveLength(0);
  cleanup();
  portal.today.dailyDone = false;
  portal.access = { questionsLeft: 0 } as never;
  log(true);
  expect(daily()).toHaveLength(0);
});

it("empty bookmarks open the last set's questions, and leave the Fix button the one main button", () => {
  log(true, one(false));
  lens("Bookmarks");
  expect(daily()).toHaveLength(0);
  expect(screen.getByRole("button", { name: /^Fix 1 mistake/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Bookmark one from your last set" }));
  expect(screen.getByText("Question 1")).toBeTruthy();
});

it("says exam when the last sitting was one", () => {
  log(true, one(true, "exam"));
  lens("Bookmarks");
  expect(screen.getByRole("button", { name: "Bookmark one from your last exam" })).toBeTruthy();
});
