// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { RunView } from "@/lib/assembler/run-types";
import { scoreRound, type TrialRoundResult } from "@/lib/student/time-trial";

vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
// the level check's result (RunEnd) saves the plan's days with the account: no server here
vi.mock("@/lib/portal/settings-actions", () => ({ actionSaveStudyChoice: vi.fn() }));
vi.mock("./FlowFrame", () => ({
  FlowFrame: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));
import { TrialEnd, trialVerdict } from "./TrialEnd";

const trial = (correct: number, answered = 27, elapsed = 1700): TrialRoundResult =>
  scoreRound({
    section: "reading",
    start: {
      round: 2,
      multiplier: 1,
      baseline: { accuracy: 0.73, basis: "history", sample: 100 },
    },
    limitSeconds: 1920,
    elapsedSeconds: elapsed,
    correct,
    answered,
    questions: 27,
  });

const view = (t: TrialRoundResult): RunView => ({
  id: "r1",
  kind: "time-trial",
  title: "Time trial",
  scope: "reading",
  grading: "end",
  startedAt: "2026-11-12T08:00:00.000Z",
  completedAt: "2026-11-12T08:30:00.000Z",
  sections: [],
  current: null,
  reviews: {},
  answered: t.answered,
  total: 27,
  result: { right: t.correct, total: 27, sections: [], skills: [], tokens: 0, trial: t },
});

const user = { name: "Sam", email: null, streak: 0 };

describe("TrialEnd", () => {
  it("shows accuracy, time used, this round's and next round's pace, and one main action", () => {
    render(
      <TrialEnd
        user={user}
        run={view(trial(24))}
        exitHref="/dashboard/student?page=library"
        nextHref="/learn/time-trial?section=reading&again=1"
      />
    );
    expect(screen.getByRole("heading", { name: "Round 2 done" })).toBeInTheDocument();
    expect(screen.getByText("89%")).toBeInTheDocument();
    expect(screen.getByText("68%")).toBeInTheDocument();
    expect(screen.getByText("28:20")).toBeInTheDocument();
    expect(screen.getByText("32:00")).toBeInTheDocument();
    expect(screen.getByText("Level 1")).toBeInTheDocument();
    expect(screen.getByText("Level 2")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Next round" })).toHaveAttribute(
      "href",
      "/learn/time-trial?section=reading&again=1"
    );
    expect(screen.getByRole("link", { name: "Done" })).toHaveAttribute(
      "href",
      "/dashboard/student?page=library"
    );
  });

  it("says time is up when the clock ran out", () => {
    render(<TrialEnd user={user} run={view(trial(14, 18, 2400))} exitHref="/" nextHref="/n" />);
    expect(screen.getByRole("heading", { name: "Time is up" })).toBeInTheDocument();
  });
});

describe("trialVerdict", () => {
  it("explains the next pace", () => {
    expect(trialVerdict(trial(24))).toBe(
      "Your bar was 68% (your untimed accuracy is 73%). You kept it, so Level 2 is next."
    );
    expect(trialVerdict(trial(18))).toBe(
      "Your bar was 68% (your untimed accuracy is 73%). Next round stays at this level until you get 68% or more right."
    );
    expect(trialVerdict(trial(20, 22, 1920))).toBe(
      "Your bar was 68% (your untimed accuracy is 73%). The clock ran out first, so next round stays at this level."
    );
  });
});
