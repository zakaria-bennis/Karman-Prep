// @vitest-environment jsdom
// Today, the study plan of a Pro or Free student (founder, 2026-12-22): the Daily 10 and the Challenge
// are two of the day's things, one Start is bright, each task opens its own activity, and Free's later
// days wait behind the trial.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import kit from "@/components/portal-kit/kit.module.css";

const { play, refresh, opened, openLesson } = vi.hoisted(() => ({
  play: vi.fn(),
  openLesson: vi.fn(),
  refresh: vi.fn(),
  opened: vi.fn(async () => ({ ok: true })),
}));
let data: unknown = null;
const warm = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("./portalData", () => ({
  usePortalData: () => data,
  useToday: () => new Date(2026, 11, 22),
}));
let lessonClosed: (lesson: string, finished: boolean) => void = () => {};
vi.mock("./lesson/useLessonPlayer", () => ({
  useLessonPlayer: (onClosed: typeof lessonClosed) => {
    lessonClosed = onClosed;
    return { layer: null, open: openLesson, failed: null };
  },
}));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play }) }));
vi.mock("./HomeworkBuddy", () => ({
  Buddy: () => null,
  ClassButton: () => null,
  Ticker: ({ lines }: { lines: string[] }) => <p>{lines.join("|")}</p>,
}));
vi.mock("./HomeworkShore", () => ({ Shore: () => null }));
vi.mock("./accessories", () => ({ ACCESSORIES: [], Dressed: () => null }));
vi.mock("./equipped", () => ({
  useEquipped: () => ({ face: "fox", outfit: {} }),
  setEquipped: vi.fn(),
}));
vi.mock("./play/warm", () => ({ useWarm: warm }));
const firstToday = vi.hoisted(() => vi.fn(() => false));
vi.mock("./HomeworkChallenge", () => ({
  ChallengeBanner: () => <div>Challenge banner</div>,
  ChallengeCard: ({ quiet }: { quiet: boolean }) => (
    <div>Challenge {quiet ? "quiet" : "bright"}</div>
  ),
  firstToday,
}));
vi.mock("./homeworkMotion", async (actual) => ({
  ...(await actual<typeof import("./homeworkMotion")>()),
  arrive: vi.fn(),
  calm: () => true,
  finish: (_: unknown, then: () => void) => then(),
  stir: vi.fn(),
  useClock: () => new Date(2026, 11, 22, 11).getTime(),
}));
vi.mock("./Workshops", () => ({ useWorkshops: () => [], useSpot: vi.fn() }));
vi.mock("@/lib/study-plan/actions", () => ({ planTaskDoneAction: opened }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import Homework from "./Homework";
import { markTourDone, restartTour } from "./tour/tourStore";
import type { TaskType } from "@/lib/study-plan/engine";
import { workOfTask } from "@/lib/study-plan/work";

const TODAY = "2026-12-22";
const task = (type: TaskType, skillId: string) => ({
  id: `${type}:${skillId}:${TODAY}`,
  type,
  skillId,
  why: "New skill",
  since: TODAY,
});
const student = (over: { dailyDone?: boolean; locked?: boolean; due?: string | null } = {}) => ({
  homework: {
    work: [task("lesson", "rw-main-idea"), task("set", "m-percentages")].map((t) =>
      workOfTask(t, TODAY, TODAY, over.locked ?? false)
    ),
    classes: [],
    dailyDone: over.dailyDone ?? false,
    challengeDone: over.dailyDone ?? false,
    weekNow: 1,
    weeks: null,
    examOpensOn: null,
    plan: { examDue: over.due === undefined ? "2026-12-26" : over.due, examNumber: 2 },
  },
});
const show = () => render(<Homework examOpen={false} intro={0} onTrail={() => {}} planned />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Today", () => {
  it("keeps the challenge's banner back until a new student's tour is over", () => {
    data = student();
    restartTour();
    firstToday.mockReturnValue(true);
    render(<Homework examOpen={false} intro={0} tours onTrail={() => {}} planned />);
    // the day is not used up either: a reload in the middle of the tour still brings the banner
    expect(firstToday).not.toHaveBeenCalled();
    expect(screen.queryByText("Challenge banner")).toBeNull();
    act(() => markTourDone());
    expect(screen.getByText("Challenge banner")).toBeTruthy();
    firstToday.mockReturnValue(false);
  });

  it("counts the Daily 10 and the Challenge with the plan's tasks", () => {
    data = student();
    show();
    expect(screen.getByLabelText("4 left today").textContent).toBe("4");
    expect(screen.getByText(/4 left today/)).toBeTruthy();
  });

  it("has one bright Start, on what comes first", () => {
    data = student();
    show();
    expect(screen.getByText("Challenge quiet")).toBeTruthy();
    const starts = screen.getAllByRole("button", { name: /^Start (the|Central|Perc)/ });
    expect(starts.map((b) => b.classList.contains(kit.go))).toEqual([true, false, false]);
    cleanup();
    data = student({ dailyDone: true });
    show();
    const next = screen.getAllByRole("button", { name: /^Start (Central|Perc)/ });
    expect(next.map((b) => b.classList.contains(kit.go))).toEqual([true, false]);
  });

  it("opens a lesson over the page, done when it is finished, and a set in the quiz", async () => {
    data = student();
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start Central ideas" }));
    expect(openLesson).toHaveBeenCalledWith("rw-main-idea");
    // leaving half way leaves it on the list
    lessonClosed("rw-main-idea", false);
    expect(opened).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Start Central ideas" }));
    act(() => lessonClosed("rw-main-idea", true));
    expect(opened).toHaveBeenCalledWith({ taskId: `lesson:rw-main-idea:${TODAY}` });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
    expect(play).toHaveBeenCalledWith({
      kind: "set",
      skillId: "m-percentages",
      skill: "Percentages",
    });
  });

  it("opens the plan's pack alone, and keeps it as done at its last card", async () => {
    localStorage.clear();
    data = student();
    (data as ReturnType<typeof student>).homework.work.push(
      workOfTask(task("cards", "transitions-1"), TODAY, TODAY, false)
    );
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start Transitions" }));
    expect(await screen.findByRole("button", { name: /for example Turn over/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Prefixes" })).toBeNull();
    for (let i = 0; i < 18; i++) fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(opened).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(opened).toHaveBeenCalledExactlyOnceWith({ taskId: `cards:transitions-1:${TODAY}` });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("button", { name: "Start Transitions" })).toBeNull();
    expect(screen.getByLabelText("4 left today")).toBeTruthy();
  });

  it("starts an easier set and a review as what they are", () => {
    data = student({ dailyDone: true });
    (data as ReturnType<typeof student>).homework.work = [
      { ...task("set", "m-circles"), aim: "easier" as const },
      task("review", "rw-main-idea"),
      task("review", "mistakes"),
    ].map((t) => workOfTask(t, TODAY, TODAY, false));
    show();
    for (const name of ["Circle", "Central ideas", "Mistakes to fix"])
      fireEvent.click(screen.getByRole("button", { name: new RegExp(`^Start ${name}`) }));
    expect(play.mock.calls.map(([r]) => r)).toEqual([
      expect.objectContaining({ kind: "set", skillId: "m-circles", aim: "easier" }),
      { kind: "review", skillId: "rw-main-idea" },
      { kind: "review", skillId: undefined },
    ]);
  });

  it("starts a time trial on its skills", () => {
    data = student({ dailyDone: true });
    const skills = ["m-circles", "m-lines-and-angles"];
    (data as ReturnType<typeof student>).homework.work = [
      workOfTask({ ...task("trial", skills[0]), skills }, TODAY, TODAY, false),
    ];
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start Geometry and Trigonometry" }));
    expect(play).toHaveBeenCalledWith({
      kind: "trial",
      scope: { kind: "skills", skillIds: skills },
    });
  });

  it("keeps the next two things ready: the Daily 10, then the first task that plays", () => {
    data = student();
    show();
    const set = { kind: "set", skillId: "m-percentages", skill: "Percentages" };
    expect(warm.mock.lastCall![0]).toEqual([{ kind: "daily" }, set]);
    cleanup();
    data = student({ dailyDone: true });
    show();
    expect(warm.mock.lastCall![0]).toEqual([set]);
  });

  it("names the week's focus, and offers Endless mode only once the day is done", () => {
    data = student();
    show();
    expect(screen.queryByText("This week")).toBeNull();
    expect(screen.queryByRole("region", { name: "Want more?" })).toBeNull();
    cleanup();
    data = student({ dailyDone: true });
    const { homework } = data as ReturnType<typeof student>;
    homework.work = [];
    Object.assign(homework.plan, { focus: ["Percentages", "Central ideas"] });
    show();
    expect(screen.getByText("This week").parentElement?.textContent).toContain("Percentages");
    fireEvent.click(screen.getByRole("button", { name: "Math" }));
    expect(play).toHaveBeenCalledWith({
      kind: "endless",
      scope: { kind: "section", section: "Math" },
    });
  });

  it("puts Free's later days behind the trial", () => {
    data = student({ locked: true });
    show();
    expect(screen.queryByRole("button", { name: "Start Percentages" })).toBeNull();
    expect(screen.getByRole("link", { name: "Unlock Percentages" })).toBeTruthy();
  });

  it("shows when the exam is due, never locked, and no banner when none is", () => {
    data = student();
    show();
    expect(screen.getByText(/Due Saturday/)).toBeTruthy();
    expect(screen.getByText("3d 13h")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start anyway" })).toBeTruthy();
    cleanup();
    data = student({ due: null });
    show();
    expect(screen.queryByLabelText("Full-length exam")).toBeNull();
  });
});
