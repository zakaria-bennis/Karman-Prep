// @vitest-environment jsdom

// A parent's Home and Progress, each with its own job (founder, 2026-12-30): Home says what is next, where the
// score is now and how this week goes; Progress says how far the score has come. A part that could not be read
// says so and never reads as "nothing".
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock("@/app/dashboard/student/_portal/SchedulePhoto", () => ({ default: () => null }));
vi.mock("@/app/dashboard/student/_portal/exam-scenes/ExamScene", () => ({
  ExamScene: ({ scene }: { scene: { id: string } }) => <i data-testid="scene">{scene.id}</i>,
}));

import { sampleView } from "@/app/dev/parent/samples";
import type { ChildView } from "@/lib/parent/view";
import { Ctx, OneChild, type ParentPortal } from "./context";
import { Home } from "./Home";
import { Progress } from "./Progress";
import { Schedule } from "./Schedule";

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

const show = (
  sample: Parameters<typeof sampleView>[0],
  over: Partial<ChildView> = {},
  page = <Home />,
  rail = true
) => {
  const data = sampleView(sample, undefined);
  const child = { ...data.child!, thread: [], ...over };
  const value: ParentPortal = {
    data: { ...data, child },
    child,
    rail,
    still: true,
    dark: true,
    setDark: () => {},
    go: () => {},
    ask: () => {},
    say: () => {},
    refresh: () => {},
  };
  return render(<Ctx.Provider value={value}>{page}</Ctx.Provider>);
};
const next = () => screen.queryByRole("region", { name: "Next" });
const week = () => within(screen.getByRole("region", { name: /’s week$/ }));

describe("what is next", () => {
  it("is the session on Private and the class on the Cohort, by the tutor's first name, with a clock", () => {
    show("private");
    expect(next()!.textContent).toMatch(/Session with Elena/);
    expect(within(next()!).getByRole("timer")).toBeTruthy();
    cleanup();
    show("cohort");
    expect(next()!.textContent).toMatch(/Class with Elena/);
  });

  it("stands on a scene with no animal in it", () => {
    for (const plan of ["private", "cohort"]) {
      show(plan);
      expect(["balloons", "northern-lights"]).toContain(screen.getByTestId("scene").textContent);
      cleanup();
    }
  });

  it("is Join in the clock's place while a class is open", () => {
    const from = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    const base = sampleView("private", undefined).child!.upcoming[0];
    const session = {
      ...{ ...base, kind: "Class" as const },
      startsAt: from(5),
      endsAt: from(65),
      joinUrl: "https://zoom.us/j/1",
    };
    show("private", { upcoming: [session] });
    expect(within(next()!).getByRole("link", { name: "Join" })).toBeTruthy();
    expect(within(next()!).queryByRole("timer")).toBeNull();
  });

  it("has the time and no way in while a 1:1 session runs: the student joins it alone", () => {
    const from = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
    const base = sampleView("private", undefined).child!.upcoming[0];
    const session = { ...base, startsAt: from(-5), endsAt: from(55), joinUrl: null };
    show("private", { upcoming: [session] });
    expect(next()!.textContent).toMatch(/Session with .*Now/);
    expect(within(next()!).queryByRole("link")).toBeNull();
    cleanup();
    const later = { ...session, startsAt: from(30), endsAt: from(90) };
    show("private", { upcoming: [later] }, <Schedule />);
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    cleanup();
    show("private", { upcoming: [session] }, <Schedule />);
    expect(screen.queryByRole("link", { name: /Join/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("goes to the one after when a session ends while the page is open", () => {
    vi.useFakeTimers();
    try {
      const from = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
      const base = sampleView("private", undefined).child!.upcoming[0];
      const at = (id: string, start: number, by: string) => ({
        ...{ ...base, id, with: by, joinUrl: "https://zoom.us/j/1" },
        ...{ startsAt: from(start), endsAt: from(start + 60) },
      });
      show("private", { upcoming: [at("a", -59, "Elena"), at("b", 600, "Omar")] });
      expect(next()!.textContent).toMatch(/Elena/);
      act(() => void vi.advanceTimersByTime(2 * 60_000));
      expect(next()!.textContent).toMatch(/Omar/);
    } finally {
      vi.useRealTimers();
    }
  });

  it("brings Join on Schedule at a class's time", () => {
    vi.useFakeTimers();
    try {
      const from = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
      const base = sampleView("private", undefined).child!.upcoming[0];
      const session = {
        ...{ ...base, kind: "Class" as const },
        startsAt: from(11),
        endsAt: from(71),
        joinUrl: "https://zoom.us/j/1",
      };
      show("private", { upcoming: [session] }, <Schedule />);
      expect(screen.queryByRole("link", { name: "Join now" })).toBeNull();
      act(() => void vi.advanceTimersByTime(2 * 60_000));
      expect(screen.getByRole("link", { name: "Join now" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("is nothing on Pro, and says so when the sessions could not be read", () => {
    show("usual");
    expect(next()).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    cleanup();
    show("private", { upcoming: [], failed: ["sessions"] });
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});

describe("this week", () => {
  it("counts homework from the student's own week, with what is late", () => {
    const { day } = sampleView("usual", undefined).child!;
    show("usual", { day: { ...day, week: { done: 2, given: 5, late: 1 } } });
    expect(week().getByRole("img", { name: "2 of 5 done" })).toBeTruthy();
    expect(week().getByText("1 late")).toBeTruthy();
    cleanup();
    show("usual", { day: { ...day, week: { done: 0, given: 0, late: 0 } } });
    expect(week().getByText("None yet")).toBeTruthy();
  });

  it("says No practice only when the time was read and there was none", () => {
    show("never");
    expect(week().getByText("No practice")).toBeTruthy();
    cleanup();
    const { day } = sampleView("usual", undefined).child!;
    show("usual", { failed: ["progress", "day"], day: { ...day, failed: true } });
    expect(screen.queryByText("No practice")).toBeNull();
    expect(screen.queryByText("No score yet")).toBeNull();
    expect(week().getAllByRole("alert")).toHaveLength(2);
  });
});

describe("the score", () => {
  it("is where it is now on Home, and how far it has come on Progress", () => {
    show("usual");
    const now = screen.getByRole("region", { name: "Predicted score" });
    expect(within(now).getByText("1260")).toBeTruthy();
    expect(within(now).getByText(/days to the SAT/)).toBeTruthy();
    expect(within(now).queryByRole("button")).toBeNull();
    cleanup();
    show("usual", {}, <Progress onDay={() => {}} tab="Score" onTab={() => {}} />);
    const come = screen.getByRole("region", { name: "Predicted score" });
    expect(within(come).getByText("+80")).toBeTruthy();
    expect(within(come).getByText("1180 to 1260")).toBeTruthy();
    expect(screen.queryByText(/to the SAT|to your SAT/)).toBeNull();
    expect(screen.getByRole("region", { name: "Practice time" })).toBeTruthy();
  });

  it("waits for two exams", () => {
    show("never");
    expect(screen.getByText("No score yet")).toBeTruthy();
    expect(screen.getByText("0 of 2 exams taken")).toBeTruthy();
  });
});

it("keeps the way to the Guarantee on a phone's Progress, where the bar has no room for it", () => {
  show("private", {}, <Progress onDay={() => {}} tab="Score" onTab={() => {}} />, false);
  expect(screen.getByRole("button", { name: /Guarantee/ })).toBeTruthy();
  cleanup();
  show("private", {}, <Progress onDay={() => {}} tab="Score" onTab={() => {}} />);
  expect(screen.queryByRole("button", { name: /Guarantee/ })).toBeNull();
});

it("a page sliding away keeps its own child while the portal opens another (2027-01-01: it failed)", () => {
  const at = (child: string) => {
    const data = sampleView("two", child);
    const value = { data, child: data.child, rail: true, still: true, dark: true } as ParentPortal;
    return (
      <Ctx.Provider value={{ ...value, go: () => {}, ask: () => {}, say: () => {} }}>
        <OneChild>
          <Progress onDay={() => {}} tab="Calendar" onTab={() => {}} />
        </OneChild>
      </Ctx.Provider>
    );
  };
  const { container, rerender } = render(at("usual"));
  const before = container.textContent;
  rerender(at("quiet"));
  expect(container.textContent).toBe(before);
});
