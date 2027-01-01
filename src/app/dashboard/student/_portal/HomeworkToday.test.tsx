// @vitest-environment jsdom
// Today, the study plan of a Pro or Free student (founder, 2026-12-22): the Daily 10 and the Challenge
// are two of the day's things, one Start is bright, each task opens its own activity, and Free's later
// days wait behind the trial.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import kit from "@/components/portal-kit/kit.module.css";

const { play, refresh, opened, openLesson } = vi.hoisted(() => ({
  play: vi.fn(),
  openLesson: vi.fn(),
  refresh: vi.fn(),
  opened: vi.fn(async () => ({ ok: true })),
}));
let data: unknown = null;
let skills: unknown = { Math: [], "Reading and Writing": [] };
const warm = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: refresh }) }));
vi.mock("./portalData", () => ({
  usePortalData: () => data,
  useSkills: () => skills,
  useStreak: () => (data as { streak: number }).streak,
  useToday: () => new Date(2026, 11, 22),
}));
let lessonClosed: (lesson: string, finished: boolean) => void = () => {};
vi.mock("./lesson/useLessonPlayer", () => ({
  useLessonPlayer: (onClosed: typeof lessonClosed) => {
    lessonClosed = onClosed;
    return { layer: null, open: openLesson, failed: null };
  },
}));
let closed: (
  finished: boolean,
  at?: { answered: number; total: number },
  blank?: boolean
) => void = () => {};
let next: { name: string; minutes?: number; go(): void } | null | undefined;
vi.mock("./play/usePlay", () => ({
  usePlay: (actions: { next?: typeof next } | undefined, onClosed: typeof closed) => {
    next = actions?.next;
    closed = onClosed;
    return { layer: null, play };
  },
}));
vi.mock("./HomeworkBuddy", () => ({
  Buddy: ({ feeling }: { feeling?: string }) => <i data-testid="karman">{feeling ?? "rests"}</i>,
  ClassButton: () => <i>next class</i>,
  Ticker: ({ lines }: { lines: string[] }) => <p>{lines.join("|")}</p>,
}));
vi.mock("./exam-scenes/ExamScene", () => ({ ExamScene: () => null }));
vi.mock("./FirstLight", () => ({ FirstLight: () => null }));
vi.mock("./accessories", () => ({ ACCESSORIES: [], Dressed: () => null }));
vi.mock("./equipped", () => ({
  useEquipped: () => ({ face: "fox", outfit: {} }),
  setEquipped: vi.fn(),
}));
vi.mock("./play/warm", () => ({ useWarm: warm }));
const first = vi.hoisted(() => ({ today: false, asked: vi.fn() }));
vi.mock("./HomeworkChallenge", () => ({
  firstToday: () => {
    first.asked();
    return first.today;
  },
  ChallengeFlight: ({
    onClosed,
    next,
  }: {
    onClosed(done: boolean): void;
    next?: { go(): void } | null;
  }) => (
    <button
      type="button"
      onClick={() => {
        onClosed(true);
        next?.go();
      }}
    >
      answer both
    </button>
  ),
  ChallengeCard: ({ big, onStart }: { big: boolean; onStart(): void }) => (
    <button type="button" onClick={onStart}>
      Challenge {big ? "big" : "small"}
    </button>
  ),
}));
const clock = vi.hoisted(() => ({ hour: 11 }));
vi.mock("./homeworkMotion", async (actual) => ({
  ...(await actual<typeof import("./homeworkMotion")>()),
  arrive: vi.fn(),
  calm: () => true,
  finish: (_: unknown, then: () => void) => then(),
  stir: vi.fn(),
  useClock: () => new Date(2026, 11, 22, clock.hour).getTime(),
}));
vi.mock("./Workshops", () => ({ useWorkshops: () => [], useSpot: vi.fn() }));
vi.mock("@/lib/study-plan/actions", () => ({ planTaskDoneAction: opened }));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import Homework from "./Homework";
import { startAtHome } from "./nextTask";
import { closeUpgrade, useUpgrade } from "./upgradeStore";
import { closeTrialOffer, useTrialOffer } from "./trial/offerStore";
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
const student = (
  over: {
    dailyDone?: boolean;
    locked?: boolean;
    due?: string | null;
    form?: number | null;
    kept?: boolean | null;
    streak?: number;
  } = {}
) => ({
  streak: over.streak ?? 6,
  today: {
    dailyDone: over.dailyDone ?? false,
    challengeDone: over.dailyDone ?? false,
    kept: over.kept === undefined ? !!over.dailyDone : over.kept,
  },
  student: { days: 20, exams: [] },
  planId: "pro",
  access: { questionsLeft: null as number | null },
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
    plan: {
      examDue: over.due === undefined ? "2026-12-26" : over.due,
      examForm: over.form ?? null,
    },
  },
});
const show = () => render(<Homework examOpen={false} onTrail={() => {}} planned />);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Today", () => {
  it("keeps the challenge's opening back until a new student's tour is over", () => {
    data = student();
    restartTour();
    first.today = true;
    render(<Homework examOpen={false} tours onTrail={() => {}} planned />);
    // the day is not used up either: a reload in the middle of the tour still brings it
    expect(first.asked).not.toHaveBeenCalled();
    expect(screen.queryByText("answer both")).toBeNull();
    act(() => markTourDone());
    expect(screen.getByText("answer both")).toBeTruthy();
    first.today = false;
  });

  it("counts the Daily 10 and the Challenge with the plan's tasks", () => {
    data = student();
    show();
    expect(screen.getByLabelText("4 left today").textContent).toBe("4");
    expect(screen.getByText(/4 left today/)).toBeTruthy();
  });

  it("on a Cohort before class work, shows the class ahead, and the exam waits out a class day", () => {
    const at = new Date(2026, 11, 22, 18).getTime();
    const mine = student({ due: TODAY });
    data = {
      ...mine,
      plan: "cohort",
      planId: "cohort",
      homework: {
        ...mine.homework,
        classes: [{ from: 0, time: "6:00 PM", at, joinUrl: null }],
        examOpensOn: "2026-12-23",
      },
    };
    show();
    expect(screen.getByLabelText("4 left today")).toBeTruthy();
    expect(screen.getByText("next class")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Start .*exam/i })).toBeNull();
  });

  it("on a Cohort with no class yet, says so before what is left today", () => {
    data = { ...student(), plan: "cohort", planId: "cohort", placementPending: true };
    show();
    expect(screen.getByText(/^Matching you with a tutor\|4 left today/)).toBeTruthy();
    cleanup();
    data = { ...student(), plan: "cohort", planId: "cohort", placementPending: false };
    show();
    expect(screen.queryByText(/Matching you/)).toBeNull();
  });

  it("has one bright Start, on what comes first", () => {
    data = student();
    show();
    // the Challenge first (founder, 2026-12-23), then the Daily 10 takes its place
    expect(screen.getByText("Challenge big")).toBeTruthy();
    const bright = () =>
      screen
        .getAllByRole("button", { name: /^Start (the|Central|Perc)/ })
        .map((b) => b.classList.contains(kit.go));
    expect(bright()).toEqual([false, false, false]);
    fireEvent.click(screen.getByText("Challenge big"));
    fireEvent.click(screen.getByRole("button", { name: "answer both" }));
    // its ending went on to the Daily 10; left at once, that is the big card now
    expect(play).toHaveBeenCalledExactlyOnceWith({ kind: "daily" });
    act(() => closed(false));
    expect(screen.queryByText("Challenge big")).toBeNull();
    expect(bright()).toEqual([true, false, false]);
    expect(screen.getByText("15 min")).toBeTruthy();
    cleanup();
    data = student({ dailyDone: true });
    show();
    const next = screen.getAllByRole("button", { name: /^Start (Central|Perc)/ });
    expect(next.map((b) => b.classList.contains(kit.go))).toEqual([true, false]);
  });

  it("puts a school class's homework before everything, with the one bright Start", () => {
    const own = student();
    const given = {
      id: "school:a",
      kind: "math" as const,
      sort: "skill" as const,
      name: "Class set",
      much: "8 questions, due Friday, Period 2",
      state: "todo" as const,
      from: 0,
      href: null,
      waits: true,
      className: "Period 2",
      classWork: { id: "a", skillId: "m-percentages" },
    };
    data = { ...own, homework: { ...own.homework, work: [given, ...own.homework.work] } };
    show();
    const starts = screen.getAllByRole("button", {
      name: /^(Start (the|Class|Central|Perc)|Challenge)/,
    });
    expect(starts[0].getAttribute("aria-label") ?? starts[0].textContent).toContain("Class set");
    expect(starts.map((b) => b.classList.contains(kit.go))).toEqual([
      true,
      ...starts.slice(1).map(() => false),
    ]);
    expect(screen.queryByText("Challenge big")).toBeNull();
  });

  it("a class's exam due another day waits without the bright Start", () => {
    const own = student();
    const exam = {
      id: "school:e",
      kind: "mixed" as const,
      sort: "skill" as const,
      name: "Class exam",
      much: "98 questions, due Friday, Period 2",
      state: "todo" as const,
      from: 0,
      href: "/exam",
      waits: true,
      className: "Period 2",
    };
    data = { ...own, homework: { ...own.homework, work: [exam, ...own.homework.work] } };
    show();
    expect(screen.getByText("Challenge big")).toBeTruthy();
    const start = screen.getByRole("button", { name: /^Start Class exam/ });
    expect(start.classList.contains(kit.go)).toBe(false);
  });

  it("has one bright Start for a class or tutored student too", () => {
    data = student({ dailyDone: true });
    render(<Homework examOpen={false} onTrail={() => {}} />);
    const starts = screen.getAllByRole("button", { name: /^Start (Central|Perc)/ });
    expect(starts.map((b) => b.classList.contains(kit.go))).toEqual([true, false]);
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

  it("opens the plan's pack alone, and keeps it as done once its pile is empty", async () => {
    localStorage.clear();
    data = student();
    (data as ReturnType<typeof student>).homework.work.push(
      workOfTask(task("cards", "transitions-1"), TODAY, TODAY, false)
    );
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start Transitions" }));
    // the flashcards are fetched when they are opened, which a busy computer takes its time over
    expect(
      await screen.findByRole("button", { name: /for example Turn over/ }, { timeout: 4000 })
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Prefixes" })).toBeNull();
    const got = (at: number) => {
      const on = screen.getByRole("button", { name: "Got it" });
      fireEvent(on, Object.defineProperty(createEvent.click(on), "timeStamp", { value: at }));
    };
    for (let i = 0; i < 19; i++) got(1000 + i * 1000);
    expect(opened).not.toHaveBeenCalled();
    got(20_000);
    expect(opened).toHaveBeenCalledExactlyOnceWith({ taskId: `cards:transitions-1:${TODAY}` });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    // its last button goes on to what is next on the day
    fireEvent.click(screen.getByRole("button", { name: "Next: Challenge" }));
    expect(screen.getByRole("button", { name: "answer both" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start Transitions" })).toBeNull();
    expect(screen.getByLabelText("4 left today")).toBeTruthy();
  });

  it("keeps what is started and left early, with how far they got", () => {
    data = student();
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start the Daily 10" }));
    expect(play).toHaveBeenLastCalledWith({ kind: "daily" });
    // on the list while it is open, and after it is closed at its fourth question
    expect(screen.getByRole("button", { name: "Start the Daily 10" })).toBeTruthy();
    act(() => closed(false, { answered: 4, total: 10 }));
    expect(screen.getByRole("button", { name: "Keep going with the Daily 10" })).toBeTruthy();
    expect(screen.getByText("4 of 10")).toBeTruthy();
    expect(screen.getByLabelText("4 left today")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
    act(() => closed(false, { answered: 0, total: 8 }));
    expect(screen.getByRole("button", { name: "Start Percentages" })).toBeTruthy();
    // finished, it leaves the list
    fireEvent.click(screen.getByRole("button", { name: "Keep going with the Daily 10" }));
    act(() => closed(true));
    expect(screen.queryByRole("button", { name: /the Daily 10$/ })).toBeNull();
    expect(screen.getByLabelText("3 left today")).toBeTruthy();
  });

  it("shows the streak in the corner, and what starts one", () => {
    const says = (over: Parameters<typeof student>[0]) => {
      data = student(over);
      show();
      const line = screen.queryByText(/streak$/)?.textContent ?? null;
      cleanup();
      return line;
    };
    expect(says({ streak: 6 })).toBe("6 day streak");
    expect(says({ streak: 0 })).toBe("One task starts a streak");
    // whatever kept it: here a set, with the Daily 10 still open
    expect(says({ streak: 7, kept: true })).toBe("7 day streak");
    // unread: nothing is made up
    expect(says({ streak: 0, kept: null })).toBeNull();
  });

  it("leads from each ending to the next thing, in whatever order they are done", () => {
    data = student();
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start the Daily 10" }));
    expect(next).toMatchObject({ name: "Challenge", minutes: 5 });
    // the ending's button closes the Daily 10, then opens what is next
    act(() => {
      closed(true);
      next!.go();
    });
    expect(screen.queryByRole("button", { name: "Start the Daily 10" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "answer both" }));
    expect(openLesson).toHaveBeenCalledWith("rw-main-idea");
    expect(screen.queryByText(/^Challenge/)).toBeNull();
    // out of order, it still goes to the first thing left, never to the one just done
    fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
    expect(next).toMatchObject({ name: "Central ideas" });
  });

  it("offers nothing more when the day's last thing is done", () => {
    data = student({ dailyDone: true });
    (data as ReturnType<typeof student>).homework.work = [
      workOfTask(task("set", "m-percentages"), TODAY, TODAY, false),
    ];
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start Percentages" }));
    expect(next).toBeNull();
  });

  it("starts what an ending elsewhere in the portal asked for", () => {
    data = student();
    startAtHome("daily");
    show();
    expect(play).toHaveBeenCalledExactlyOnceWith({ kind: "daily" });
  });

  it("keeps the exam under the day's tasks until the day it is due", () => {
    const above = () => {
      const exam = screen.getByRole("region", { name: "Full-length exam" });
      const day = screen.getByRole("region", { name: "Day" });
      return !!(exam.compareDocumentPosition(day) & Node.DOCUMENT_POSITION_FOLLOWING);
    };
    data = student({ due: "2026-12-26" });
    show();
    expect(above()).toBe(false);
    cleanup();
    data = student({ due: TODAY });
    show();
    expect(above()).toBe(true);
  });

  it("counts a Daily 10 closed on its last question's feedback as done", () => {
    data = student();
    show();
    fireEvent.click(screen.getByRole("button", { name: "Start the Daily 10" }));
    act(() => closed(false, { answered: 10, total: 10 }));
    expect(screen.queryByRole("button", { name: /the Daily 10$/ })).toBeNull();
  });

  it("after a reload, says how far the account has them, on the row it belongs to", () => {
    data = { ...student(), begun: { "set:m-percentages": { answered: 5, total: 8 } } };
    show();
    expect(screen.getByRole("button", { name: "Keep going with Percentages" })).toBeTruthy();
    expect(screen.getByText("5 of 8")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start the Daily 10" })).toBeTruthy();
  });

  it("leads with a level check left half way, the one bright button", () => {
    data = { ...student(), begun: { "level-check": { answered: 13, total: 22 } } };
    show();
    const card = screen.getByRole("region", { name: "Level check" });
    expect(card.textContent).toContain("13 of 22");
    const go = screen.getByRole("link", { name: "Keep going" });
    expect(go.getAttribute("href")).toBe("/learn/diagnostic");
    expect(go.classList.contains(kit.go)).toBe(true);
    for (const b of screen.getAllByRole("button", { name: /^Start (the|Central|Perc)/ }))
      expect(b.classList.contains(kit.go)).toBe(false);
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

  it("keeps a time trial handed in with too little answered on the list", () => {
    data = student({ dailyDone: true });
    (data as ReturnType<typeof student>).homework.work = [
      workOfTask(task("trial", "m-circles"), TODAY, TODAY, false),
    ];
    show();
    const start = () => screen.queryByRole("button", { name: /^Start Circle/ });
    fireEvent.click(start()!);
    act(() => closed(true, undefined, true));
    expect(start()).not.toBeNull();
    fireEvent.click(start()!);
    act(() => closed(true, undefined, false));
    expect(start()).toBeNull();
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

  it("opens with the Challenge the first time each day, until it is done", () => {
    first.today = true;
    data = student();
    show();
    expect(screen.getByRole("button", { name: "answer both" })).toBeTruthy();
    cleanup();
    data = student({ dailyDone: true });
    show();
    expect(screen.queryByRole("button", { name: "answer both" })).toBeNull();
    first.today = false;
  });

  it("brings tomorrow up once the day is done, and keeps what was done ahead", async () => {
    const TOMORROW = "2026-12-23";
    const next = { ...task("set", "m-circles"), id: `set:m-circles:${TOMORROW}`, since: TOMORROW };
    const withTomorrow = (over = {}) => {
      const s = student({ dailyDone: true, ...over });
      s.homework.work.push(workOfTask(next, TOMORROW, TODAY, false));
      return s;
    };
    const start = () => screen.queryByRole("button", { name: /^Start now: / });
    data = withTomorrow();
    show();
    expect(start()).toBeNull();
    // the lesson, then the set: the last thing finished brings it up
    const [lesson, set] = (data as ReturnType<typeof student>).homework.work;
    for (const w of [lesson, set]) {
      fireEvent.click(screen.getByRole("button", { name: `Start ${w.name}` }));
      await act(async () =>
        w === lesson ? lessonClosed("rw-main-idea", true) : closed(true, undefined)
      );
    }
    expect(screen.getByText("Tomorrow starts with")).toBeTruthy();
    expect(start()?.textContent).toBe("Start now");
    // the one bright Start on the page is tomorrow's
    expect(screen.getByRole("button", { name: /^Start Endless/ }).className).toBe(kit.quiet);
    opened.mockClear();
    fireEvent.click(start()!);
    expect(play).toHaveBeenLastCalledWith({
      kind: "set",
      skillId: "m-circles",
      skill: workOfTask(next, TOMORROW, TODAY, false).name,
    });
    await act(async () => closed(true));
    expect(opened).toHaveBeenCalledWith({ taskId: next.id, skills: undefined });
    expect(refresh).toHaveBeenCalled();
    expect(start()).toBeNull();
  });

  it("offers Endless mode only once the day is done, with one Start, where there is more to learn", () => {
    data = student();
    show();
    expect(screen.queryByRole("region", { name: "Want more?" })).toBeNull();
    cleanup();
    data = student({ dailyDone: true });
    const { homework } = data as ReturnType<typeof student>;
    homework.work = [];
    const at = (level: number) => [{ skills: [{ name: "a skill", level }] }];
    for (const [math, reading, section] of [
      [1, 3, "Math"],
      [3, 1, "Reading and Writing"],
    ] as const) {
      skills = { Math: at(math), "Reading and Writing": at(reading) };
      show();
      fireEvent.click(screen.getByRole("button", { name: `Start Endless ${section}` }));
      expect(play).toHaveBeenLastCalledWith({
        kind: "endless",
        scope: { kind: "section", section },
      });
      cleanup();
    }
  });

  it("gets sleepy late in the evening, and only once the day is done", () => {
    const karman = (over: Parameters<typeof student>[0], hour: number) => {
      clock.hour = hour;
      data = student(over);
      if (over?.dailyDone) (data as ReturnType<typeof student>).homework.work = [];
      show();
      const feels = screen.getByTestId("karman").textContent;
      cleanup();
      return feels;
    };
    expect(karman({ dailyDone: true }, 22)).toBe("sleepy");
    expect(karman({ dailyDone: true }, 11)).toBe("rests");
    expect(karman({}, 22)).toBe("rests");
    clock.hour = 11;
  });

  it("puts Free's later days behind the trial", () => {
    data = student({ locked: true });
    show();
    expect(screen.queryByRole("button", { name: "Start Percentages" })).toBeNull();
    // pressed, it opens the free trial right here
    const Offer = () => <output>{useTrialOffer() ?? "shut"}</output>;
    render(<Offer />);
    fireEvent.click(screen.getByRole("button", { name: "Unlock Percentages" }));
    expect(screen.getByText("lock")).toBeTruthy();
    act(() => closeTrialOffer());
  });

  it("says Locked, and never Unlock, to a student in a school's class", () => {
    data = { ...student({ locked: true }), inSchool: true } as typeof data;
    show();
    expect(screen.queryByRole("button", { name: /^Unlock/ })).toBeNull();
    const locked = screen.getByRole("button", { name: "Percentages is locked" });
    expect(locked.textContent).toBe("Locked");
    const Offer = () => <output>{useTrialOffer() ?? "shut"}</output>;
    render(<Offer />);
    fireEvent.click(locked);
    expect(screen.getByText("lock")).toBeTruthy();
    act(() => closeTrialOffer());
  });

  it("counts only what a Free student out of questions can do, with Upgrade on the rest", () => {
    data = student();
    (data as ReturnType<typeof student>).access.questionsLeft = 0;
    show();
    // the Challenge and the lesson; the Daily 10 and the set ask questions
    expect(screen.getByLabelText("2 left today")).toBeTruthy();
    expect(warm).toHaveBeenLastCalledWith([]);
    expect(screen.queryByRole("button", { name: /^Start (the Daily|Percentages)/ })).toBeNull();
    const Why = () => <output>{useUpgrade() ?? "shut"}</output>;
    render(<Why />);
    for (const name of ["the Daily 10", "Percentages"]) {
      fireEvent.click(screen.getByRole("button", { name: `Upgrade for ${name}` }));
      expect(screen.getByText("questions")).toBeTruthy();
      act(() => closeUpgrade());
    }
    expect(play).not.toHaveBeenCalled();
    // the Challenge done, the one bright Start is the lesson's
    fireEvent.click(screen.getByText("Challenge big"));
    fireEvent.click(screen.getByRole("button", { name: "answer both" }));
    expect(screen.getByLabelText("1 left today")).toBeTruthy();
    expect(openLesson).toHaveBeenCalled();
    act(() => lessonClosed("rw-main-idea", false));
    expect(screen.getByRole("button", { name: "Start Central ideas" }).className).toContain(kit.go);
  });

  it("is done for the day when all that is left waits behind a plan, and offers no Endless then", () => {
    data = student({ locked: true });
    const d = data as ReturnType<typeof student>;
    d.access.questionsLeft = 0;
    d.today.challengeDone = d.homework.challengeDone = true;
    // a lesson is open on every plan, so it would still be left
    d.homework.work = d.homework.work.filter((w) => w.task?.type !== "lesson");
    show();
    expect(screen.queryByLabelText(/left today/)).toBeNull();
    expect(screen.getByText(/All done/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Want more?" })).toBeNull();
    expect(screen.getByRole("button", { name: "Upgrade for the Daily 10" })).toBeTruthy();
  });

  it("says when the next exam opens once the week's three are used, and Start anyway again after", () => {
    data = student({ form: 11 });
    const homework = (data as { homework: Record<string, unknown> }).homework;
    homework.examOpens = {
      at: "2027-01-01T22:10:00Z",
      say: "Wednesday at 4:10 pm",
    };
    show();
    expect(screen.getByRole("button", { name: "Opens Wednesday at 4:10 pm" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Start anyway" })).toBeNull();
    cleanup();
    homework.examOpens = { at: "2026-12-01T22:10:00Z", say: "Today at 4:10 pm" };
    show();
    expect(screen.getByRole("button", { name: "Start anyway" })).toBeTruthy();
  });

  it("shows when the exam is due, never locked, and no banner when none is", () => {
    data = student();
    show();
    const banner = () => screen.getByRole("region", { name: "Full-length exam" });
    expect(screen.getByText(/Due Saturday/)).toBeTruthy();
    expect(screen.getByText("4d 13h")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start anyway" })).toBeTruthy();
    // named as the exam list names it; with no word on which one it is, no number is made up
    expect(within(banner()).getByRole("heading").textContent).toBe("Full-length examExam");
    cleanup();
    data = student({ form: 11 });
    show();
    expect(within(banner()).getByRole("heading").textContent).toBe("Full-length exam 1Exam 1");
    cleanup();
    data = student({ form: 99 });
    show();
    expect(within(banner()).getByRole("heading").textContent).toBe("Placement examPlacement exam");
    cleanup();
    data = student({ due: null });
    show();
    expect(screen.queryByLabelText("Full-length exam")).toBeNull();
  });
});
