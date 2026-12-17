// @vitest-environment jsdom
// A rate has no value before the first answer (sweep, 2026-12-09): accuracy and pacing are drawn
// from that day, a real 0 stays a 0, and a count keeps its zeros. One day of answers draws a dot.
// Made-up logs only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { DayLog, Student } from "./progressData";

const m = vi.hoisted(() => ({ points: [] as { day: number; value: number }[] }));
vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({
  usePortalData: () => ({}),
  useStudent: () => null,
  useToday: () => new Date(new Date().setHours(0, 0, 0, 0)),
}));
vi.mock("./ProgressSpans", () => ({ Spans: () => null }));
vi.mock("./ProgressGraph", async (actual) => ({
  ...(await actual<typeof import("./ProgressGraph")>()),
  Graph: ({ points, from }: { points: { day: number; value: number }[]; from: number }) => {
    m.points = points;
    return <div data-testid="graph" data-from={from} />;
  },
}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import ProgressStat from "./ProgressStat";
import { ledger, startOf } from "./progressStats";

const empty = (day: number): DayLog => ({
  day,
  questions: 0,
  correct: 0,
  minutes: 0,
  daily10: false,
  exam: 0,
  pace: 0,
  sets: 0,
  fives: 0,
  challenge: false,
});
/** Ten days on the account; answers only from day `first` on. */
const logsFrom = (first: number, days = 10, correct = 3): DayLog[] =>
  Array.from({ length: days + 1 }, (_, d) =>
    d < first ? empty(d) : { ...empty(d), questions: 4, correct, minutes: 6, pace: 80 + d }
  );
const student = (days: number): Student =>
  ({ label: "real", days, exams: [], now: 0, testIn: null, log: true }) as unknown as Student;

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => cleanup());

describe("the ledger", () => {
  it("leaves the days before the first answer out of a rate, and keeps a count's zeros", () => {
    const logs = logsFrom(6);
    const book = ledger(student(10), logs);
    expect(startOf("pace", logs, 10)).toBe(6);
    expect(startOf("accuracy", logs, 10)).toBe(6);
    expect(startOf("questions", logs, 10)).toBe(0);
    // no first value carried back over the empty days
    expect(book.pace.slice(0, 6)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(book.pace[6]).toBe(86);
    expect(book.questions.slice(0, 7)).toEqual([0, 0, 0, 0, 0, 0, 4]);
  });

  it("keeps a real 0 percent as 0", () => {
    const logs = logsFrom(3, 10, 0);
    const book = ledger(student(10), logs);
    expect(startOf("accuracy", logs, 10)).toBe(3);
    expect(book.accuracy[3]).toBe(0);
  });

  it("starts pacing at the first timed answer", () => {
    const logs = logsFrom(2);
    logs[2] = { ...logs[2], timed: 0 };
    expect(startOf("pace", logs, 10)).toBe(3);
    expect(startOf("accuracy", logs, 10)).toBe(2);
  });
});

describe("a number's page", () => {
  it("draws Pacing from the first answer, the axis still from the span's start", () => {
    render(
      <ProgressStat
        rail
        student={student(10)}
        logs={logsFrom(6)}
        stat="pace"
        extraTime={1}
        onSkill={() => {}}
      />
    );
    expect(screen.getByTestId("graph").dataset.from).toBe("0");
    expect(m.points.map((p) => p.day)).toEqual([6, 7, 8, 9, 10]);
  });

  it("draws Questions answered across its span, zeros included", () => {
    render(
      <ProgressStat
        rail
        student={student(10)}
        logs={logsFrom(6)}
        stat="questions"
        extraTime={1}
        onSkill={() => {}}
      />
    );
    // a count is drawn from the span's first day (before the first answer at day 6), at 0
    const from = Number(screen.getByTestId("graph").dataset.from);
    expect(from).toBeLessThan(6);
    expect(m.points[0]).toEqual({ day: from, value: 0 });
    expect(m.points).toHaveLength(11 - from);
  });

  it("with one day of answers, draws one point and states no change", () => {
    const { container } = render(
      <ProgressStat
        rail
        student={student(10)}
        logs={logsFrom(10)}
        stat="pace"
        extraTime={1}
        onSkill={() => {}}
      />
    );
    expect(m.points).toEqual([{ day: 10, value: 90 }]);
    expect(container.textContent).toContain("0:00 all time");
  });
});
