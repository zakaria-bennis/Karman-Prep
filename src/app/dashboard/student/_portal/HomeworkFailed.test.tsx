// @vitest-environment jsdom
// Homework when the tutor's work or the review sets did not load (PR 559 review, 2026-12-09): the
// tab stays, with the week's exam banner and whatever did load, and says it didn't load where
// "Nothing due" would have been. A day with truly nothing set still says "Nothing due". Invented
// work only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

let data: unknown = null;
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("./portalData", () => ({
  useSkills: () => ({ Math: [], "Reading and Writing": [] }),
  usePortalData: () => data,
  useStreak: () => 0,
  useToday: () => new Date(2026, 11, 9),
}));
vi.mock("./play/usePlay", () => ({ usePlay: () => ({ layer: null, play: vi.fn() }) }));
vi.mock("./TodayParts", () => ({
  ClassWaits: () => null,
  NextWorkshop: () => null,
}));
vi.mock("@/lib/study-plan/actions", () => ({ planTaskDoneAction: vi.fn() }));
vi.mock("./HomeworkBuddy", () => ({
  Buddy: () => null,
  ClassButton: () => null,
  Ticker: ({ lines }: { lines: string[] }) => <p data-testid="ticker">{lines.join("|")}</p>,
}));
vi.mock("./HomeworkReinforce", () => ({ HomeworkReinforce: () => null }));
vi.mock("./HomeworkBits", async (actual) => ({
  ...(await actual<typeof import("./HomeworkBits")>()),
  ExamBanner: ({ closes, name }: { closes: number; name: string[] }) => (
    <div>{closes ? "Exam banner" : `${name[0]} done`}</div>
  ),
  DailyTen: () => null,
  Item: ({ work }: { work: { name: string } }) => <li>{work.name}</li>,
}));
vi.mock("./accessories", () => ({ Dressed: () => null }));
vi.mock("./equipped", () => ({
  useEquipped: () => ({ face: "fox", outfit: {} }),
  setEquipped: vi.fn(),
}));
vi.mock("./play/warm", () => ({ useWarm: () => () => {} }));
vi.mock("./HomeworkChallenge", () => ({
  firstToday: () => false,
  ChallengeFlight: () => null,
  ChallengeCard: () => null,
}));
vi.mock("./homeworkMotion", () => ({
  arrive: vi.fn(),
  useClock: () => Date.now(),
  useLate: () => false,
}));
vi.mock("@/lib/painting/useStill", () => ({ useStill: () => true }));

import Homework from "./Homework";
import { UNREAD_WORDS } from "./DidntLoad";

const piece = {
  id: "w1",
  kind: "mixed",
  sort: "skill",
  name: "Invented practice set",
  much: "8 questions",
  state: "todo",
  from: 0,
};
const homework = (work: unknown[], failed: boolean, exams: unknown[] = []) => ({
  student: { days: 20, exams },
  planId: "cohort",
  access: { questionsLeft: null },
  today: { dailyDone: true, challengeDone: true, kept: null },
  homework: {
    work,
    classes: [],
    dailyDone: true,
    challengeDone: true,
    weekNow: 2,
    weeks: 9,
    failed,
  },
  placementPending: false,
});
const draw = () => render(<Homework examOpen={false} onTrail={() => {}} />);

beforeEach(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});
afterEach(() => cleanup());

describe("Homework when a side read failed", () => {
  it("shows an empty day, never the made-up week, once nothing is set for a tutor's student", () => {
    data = { ...homework([], false), planId: "practice", homework: null };
    draw();
    expect(screen.getByTestId("ticker")).toHaveTextContent("Nothing due");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
  });

  it("keeps the week's exam banner, and says it didn't load instead of Nothing due", () => {
    data = homework([], true);
    draw();
    expect(screen.getByText("Exam banner")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain(UNREAD_WORDS);
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(screen.getByTestId("ticker").textContent).not.toContain("Nothing due");
  });

  it("shows the work that did load, with the line beside it", () => {
    data = homework([piece], true);
    draw();
    expect(screen.getByText("Invented practice set")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain(UNREAD_WORDS);
  });

  it("still says Nothing due when nothing was set and everything loaded", () => {
    data = homework([], false);
    draw();
    expect(screen.getByTestId("ticker").textContent).toBe("Nothing due");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("says a tutor is being found for a student who has none yet", () => {
  data = { ...homework([], false), placementPending: true };
  draw();
  expect(screen.getByTestId("ticker").textContent).toBe("Matching you with a tutor");
});

describe("Homework's time estimate", () => {
  it("leaves the time out when no piece says how many questions it has", () => {
    data = homework([{ ...piece, much: "" }], false);
    draw();
    expect(screen.getByTestId("ticker").textContent).toBe("1 assignment left today");
  });

  it("counts only the pieces that say how many questions they have", () => {
    data = homework([piece, { ...piece, id: "w2", much: "" }], false);
    draw();
    expect(screen.getByTestId("ticker").textContent).toBe(
      "2 assignments left today|About 10 minutes"
    );
  });
});

describe("the week's exam", () => {
  it("is done once one was finished this week, and is not given a number nobody chose", () => {
    data = homework([], false, [{ day: 19, score: 1200, form: 4 }]);
    draw();
    expect(screen.getByText("Full-length exam done")).toBeTruthy();
  });

  it("is still to do after an exam of an earlier week, or the placement exam", () => {
    data = homework([], false, [
      { day: 5, score: 1200, form: 4 },
      { day: 20, score: 1200, form: 99 },
    ]);
    draw();
    expect(screen.getByText("Exam banner")).toBeTruthy();
  });
});

describe("Free's questions", () => {
  const free = (questionsLeft: number) => {
    data = { ...homework([piece], false), access: { questionsLeft } };
    draw();
    return screen.getByTestId("ticker").textContent;
  };
  it("says on Today how many are left, and that they are used once none are", () => {
    expect(free(43)).toContain("43 free questions left");
    cleanup();
    expect(free(1)).toContain("1 free question left");
    cleanup();
    expect(free(0)).toContain("Your free questions are used");
  });
});

describe("a day with a class, or with work left behind", () => {
  const late = { ...piece, id: "late", state: "missing" as const, from: -1, href: "/a" };
  it("says on Today what was missed this week, in place of a bare Nothing due", () => {
    data = homework([late], false);
    draw();
    expect(screen.getByTestId("ticker").textContent).toBe("1 missed this week|Nothing due today");
    cleanup();
    // it was never open, so it was not missed
    data = homework([{ ...late, href: null }], false);
    draw();
    expect(screen.getByTestId("ticker").textContent).toBe("Nothing due");
    // nor does its own day say so
    fireEvent.click(screen.getByRole("button", { name: "The day before" }));
    expect(screen.getByTestId("ticker").textContent).toBe("Not open yet");
  });
  it("says Nothing due on an empty day only when the day did load", () => {
    data = homework([], false);
    draw();
    fireEvent.click(screen.getByRole("button", { name: "The day after" }));
    expect(screen.getByText("Nothing due", { selector: "[class*=nothing]" })).toBeTruthy();
    cleanup();
    data = homework([], true);
    draw();
    fireEvent.click(screen.getByRole("button", { name: "The day after" }));
    expect(screen.queryByText("Nothing due", { selector: "[class*=nothing]" })).toBeNull();
  });
});
