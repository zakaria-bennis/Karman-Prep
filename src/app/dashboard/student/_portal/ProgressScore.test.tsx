// @vitest-environment jsdom
// Data audit, 2026-12-04: a real account's exam may keep only its total (an older diagnostic). The
// score must then show the total alone: no section choice (not even an empty group) and no section
// numbers read aloud, since those would come from a made-up split. Invented scores only.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { Student } from "./progressData";

const m = vi.hoisted(() => ({ student: null as unknown, portal: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("./portalData", () => ({
  useStudent: () => m.student,
  usePortalData: () => m.portal,
  // today from midnight, as the portal gives it (the page's own day)
  useToday: () => new Date(new Date().setHours(0, 0, 0, 0)),
}));
vi.mock("./ProgressSpans", () => ({ Spans: () => null }));
vi.mock("./ProgressGraph", async (actual) => ({
  ...(await actual<typeof import("./ProgressGraph")>()),
  // the graph's spoken text for each day, as a list to read
  Graph: ({ points, say }: { points: { value: number }[]; say: (i: number) => string }) => (
    <ol data-testid="spoken">
      {points.map((p, i) => (
        <li key={i} data-value={p.value}>
          {say(i)}
        </li>
      ))}
    </ol>
  ),
}));
vi.mock("./useDailyTen", () => ({
  useDailyTen: () => ({ layer: null, start: vi.fn(), word: "Start Daily 10" }),
}));
vi.mock("./upgradeStore", () => ({ askUpgrade: vi.fn() }));

import ProgressScore from "./ProgressScore";

/** A real student (one with a log) with these exams, 20 days in. */
const real = (exams: Student["exams"]): Student => ({
  label: "real",
  days: 20,
  exams,
  now: 0,
  testIn: null,
  log: Array.from({ length: 21 }, (_, day) => ({
    day,
    questions: 0,
    correct: 0,
    minutes: 0,
    daily10: false,
    exam: 0,
  })) as unknown as Student["log"],
});

const show = (student: Student, wanted: string | null = null) => {
  m.student = student;
  return render(
    <ProgressScore
      student={"weeks3" as never}
      answered={150}
      free={false}
      wanted={wanted as never}
      onSpan={vi.fn()}
    />
  );
};

afterEach(() => {
  cleanup();
  m.portal = null;
});

describe("the predicted score on a real account", () => {
  it("an exam with only a total: no section numbers read aloud, no section choice", () => {
    show(
      real([
        { day: 0, score: 1100 },
        { day: 10, score: 1200, rw: 610, math: 590 },
      ])
    );
    const spoken = screen.getByTestId("spoken").textContent ?? "";
    expect(spoken).toContain("1200.");
    expect(spoken).not.toMatch(/Reading and Writing|Math/);
    expect(screen.queryByRole("group", { name: "Score shown on the graph" })).toBeNull();
  });

  it("every exam with both sections: the sections are read aloud and can be chosen", () => {
    show(
      real([
        { day: 0, score: 1100, rw: 560, math: 540 },
        { day: 10, score: 1200, rw: 610, math: 590 },
      ])
    );
    expect(screen.getByTestId("spoken").textContent).toContain(
      "1200. Reading and Writing 610, Math 590."
    );
    expect(screen.getByRole("group", { name: "Score shown on the graph" })).toBeTruthy();
  });

  it("always two section buttons: the chosen one becomes the way back to the total", () => {
    show(
      real([
        { day: 0, score: 1100, rw: 560, math: 540 },
        { day: 10, score: 1200, rw: 610, math: 590 },
      ])
    );
    const group = () => screen.getByRole("group", { name: "Score shown on the graph" });
    const says = () =>
      within(group())
        .getAllByRole("button")
        .map((b) => b.textContent);
    expect(says()).toEqual(["Reading and Writing610", "Math590"]);
    fireEvent.click(within(group()).getByText("Math"));
    expect(screen.getByRole("heading", { name: "Predicted Math score" })).toBeTruthy();
    expect(says()).toEqual(["Reading and Writing610", "Total1200"]);
    fireEvent.click(within(group()).getByText("Total"));
    expect(says()).toEqual(["Reading and Writing610", "Math590"]);
  });

  it("a day between two exams says the last exam's score, never one off the line", () => {
    show(
      real([
        { day: 0, score: 1060, rw: 530, math: 530 },
        { day: 10, score: 1240, rw: 610, math: 630 },
      ])
    );
    const says = [...screen.getByTestId("spoken").querySelectorAll("li")].map((l) => l.textContent);
    expect(new Set(says.slice(0, 10))).toEqual(
      new Set(["1060. Reading and Writing 530, Math 530."])
    );
    expect(new Set(says.slice(10))).toEqual(new Set(["1240. Reading and Writing 610, Math 630."]));
    expect(screen.getByText(/all time|past/).textContent).toBe("+180 all time");
  });

  it("a span that opens between two exams draws from the score held then straight to the next", () => {
    const exam = (day: number, total: number) => ({
      day,
      score: total,
      rw: total / 2,
      math: total / 2,
    });
    show(real([exam(2, 1000), exam(18, 1200)] as never), "7D");
    const drawn = within(screen.getByTestId("spoken"))
      .getAllByRole("listitem")
      .map((li) => Number(li.dataset.value));
    expect(drawn[0]).toBe(1000);
    const steps = drawn.slice(1).map((v, k) => v - drawn[k]);
    // no cliff from the held score up to the line of before
    expect(Math.max(...steps)).toBeLessThan(60);
    expect(drawn.at(-1)).toBe(1200);
  });

  it("one exam, with only a total: the waiting screen, no score", () => {
    show(real([{ day: 4, score: 1150 }]));
    expect(
      screen.getByRole("heading", { name: "Take 2 full-length exams to see your predicted score" })
    ).toBeTruthy();
    expect(screen.queryByTestId("spoken")).toBeNull();
  });
});

describe("the days to the SAT", () => {
  const two = real([
    { day: 0, score: 1100 },
    { day: 10, score: 1200 },
  ]);
  const badge = () => screen.queryByText(/to your SAT|Your SAT is today/)?.closest("p") ?? null;

  it("counts the days while the SAT is ahead, and says so on the day", () => {
    show({ ...two, testIn: 1 });
    expect(badge()?.textContent).toContain("1 day to your SAT");
    cleanup();
    show({ ...two, testIn: 0 });
    expect(badge()?.textContent).toContain("Your SAT is today");
  });

  it("takes the server's count for a real student, never recounting on the browser's clock", () => {
    // the server counted 0 (its Central day is the SAT day), whatever this browser's day is
    m.portal = { testDate: "2027-03-06" };
    show({ ...two, testIn: 0 });
    expect(badge()?.textContent).toContain("Your SAT is today");
    expect(badge()?.textContent).toContain("March 6");
    cleanup();
    show({ ...two, testIn: 88 });
    expect(badge()?.textContent).toContain("88 days to your SAT");
    m.portal = null;
  });

  it("shows nothing once the SAT is behind them, never a negative count", () => {
    show({ ...two, testIn: -1 });
    expect(badge()).toBeNull();
    expect(document.body.textContent).not.toMatch(/-\d+ days?/);
    cleanup();
    // a real student's saved date that has passed
    m.portal = { testDate: "2026-12-05" };
    show({ ...two, testIn: -3 });
    expect(badge()).toBeNull();
  });
});
