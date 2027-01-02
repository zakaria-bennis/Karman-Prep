// @vitest-environment jsdom
// A tutor with many students: one is found by name on Students, whose rows say on a phone when the next
// session is and what homework is open; and a session a student never came to is marked from the Schedule.
// Invented names only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { RosterStudent, TutorSession } from "@/lib/tutor-portal/types";

const calls = vi.hoisted(() => ({ own: vi.fn(), booked: vi.fn(), scroll: vi.fn() }));
const data = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("./dishonesty-actions", () => ({
  actionDishonestyRoster: vi.fn(async () => ({ ok: true, value: [] })),
}));
vi.mock("./own-session-actions", () => ({
  actionOwnNoShow: calls.own,
  actionOwnMails: async () => ({ ok: false }),
  actionCancelOwnSession: vi.fn(),
}));
vi.mock("./status-actions", () => ({ actionStartLink: vi.fn() }));
vi.mock("./away-actions", () => ({ actionSetAway: vi.fn() }));
vi.mock("./booking-actions", () => ({ actionCancelSession: vi.fn() }));
vi.mock("./CalendarLine", () => ({ CalendarLine: () => null }));
vi.mock("./MoveSession", () => ({ MoveSession: () => null, otherWeeks: () => [] }));
vi.mock("./OwnSession", () => ({ AddSession: () => null, JoinNext: () => null }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => data.current,
  useStudentById: () => (id: string) =>
    (data.current.students as RosterStudent[]).find((s) => s.id === id),
}));

import Schedule from "./Schedule";
import Students from "./Students";

const NAMES = ["Ada", "Ben", "Cole", "Dina", "Eli", "Faye", "Gus", "Hana", "Ivo"];
const students = NAMES.map((first, i) => ({
  id: `u-${first}`,
  clerkId: `c-${first}`,
  name: `${first} Test`,
  first,
  track: "code",
  cohortId: null,
  predicted: null,
  week: 0,
  lastActive: null,
  flags: 0,
  homeworkOpen: i === 0 ? 2 : 0,
  homeworkLate: 0,
  slip: null,
  slipFrom: null,
  away: null,
  nextAt: null,
  testDate: null,
}));
const session = (kind: TutorSession["kind"]) => {
  const start = Date.now() - 3 * 3_600_000;
  return {
    id: "s1",
    kind,
    start: new Date(start).toISOString(),
    end: new Date(start + 3_600_000).toISOString(),
    minutes: 60,
    who: "Ada Test",
    studentId: "u-Ada",
    cohortId: null,
    joinUrl: null,
    status: "scheduled",
    noteSent: false,
    marked: false,
  };
};

const media = (phone: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: phone && q.includes("959px"),
    addEventListener() {},
    removeEventListener() {},
  }));

beforeEach(() => {
  vi.clearAllMocks();
  media(false);
  // a Wednesday at noon, so three hours ago is this week wherever the test runs
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 13, 12) });
  window.localStorage.clear();
  Element.prototype.scrollIntoView = calls.scroll;
  data.current = {
    kind: "affiliate",
    readOnly: false,
    students,
    classes: [],
    sessions: [],
    seats: null,
  };
  data.current.now = new Date().toISOString();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("a row says what its columns are, and that no score is predicted yet", () => {
  render(<Students onGo={() => {}} />);
  expect(screen.getByRole("button", { name: /Ada Test/ })).toHaveTextContent(
    /Predicted: None yetSAT: No dateHomework: 2 openThis week: 0 questionsNext session: None/
  );
  for (const none of screen.getAllByText("None yet")) expect(none).not.toHaveClass("sr-only");
});

describe("Students", () => {
  it("finds a student by name, and says so when there is none", () => {
    render(<Students onGo={() => {}} />);
    const box = screen.getByRole("searchbox", { name: "Find a student" });
    fireEvent.change(box, { target: { value: "han" } });
    expect(screen.getByText("Hana Test")).toBeInTheDocument();
    expect(screen.queryByText("Ada Test")).toBeNull();
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(screen.getByRole("status")).toHaveTextContent("No student by that name.");
  });

  it("finds a name whatever its accents and apostrophe", () => {
    data.current.students = students.map((x, i) => (i ? x : { ...x, name: "Zoë O’Brien" }));
    render(<Students onGo={() => {}} />);
    const box = screen.getByRole("searchbox", { name: "Find a student" });
    for (const value of ["zoe", "o'brien"]) {
      fireEvent.change(box, { target: { value } });
      expect(screen.getByText("Zoë O’Brien")).toBeInTheDocument();
      expect(screen.queryByText("Ben Test")).toBeNull();
    }
  });

  it("says the next session and the homework under each name", async () => {
    render(<Students onGo={() => {}} />);
    expect(screen.getByText("2 homework open")).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(/No session booked/)).toHaveLength(9));
  });
});

describe("Schedule", () => {
  it("opens on a today that is screens down on a phone, and stays at the top on a wide screen", async () => {
    const down = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({ top: window.innerHeight + 400 } as DOMRect);
    render(<Schedule onGo={() => {}} />);
    await new Promise((r) => setTimeout(r, 40));
    expect(calls.scroll).not.toHaveBeenCalled();
    cleanup();
    media(true);
    render(<Schedule onGo={() => {}} />);
    await waitFor(() => expect(calls.scroll).toHaveBeenCalledTimes(1));
    cleanup();
    // already in view, with the page's name over it
    down.mockReturnValue({ top: 200 } as DOMRect);
    render(<Schedule onGo={() => {}} />);
    await new Promise((r) => setTimeout(r, 40));
    expect(calls.scroll).toHaveBeenCalledTimes(1);
    down.mockRestore();
  });

  it("reads a Private session from Zoom, with nothing to press", async () => {
    const of = session("private");
    const came = { student: null, tutor: { from: of.start, to: of.end, late: 0 } };
    data.current.sessions = [{ ...of, status: "no_show", came }];
    render(<Schedule onGo={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: /Ada Test/ }));
    expect(await screen.findByText(/Ada never came/)).toBeInTheDocument();
    expect(screen.getByText("Didn't join")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Ada didn't|They did) come|missed/ })).toBeNull();
  });

  it("with the plan off keeps the week, says it is the plan, and offers nothing that would be refused", async () => {
    data.current.sessions = [session("own")];
    data.current.seats = { code: "AB", used: 9, limit: 40, active: false, status: "canceled" };
    const go = vi.fn();
    render(<Schedule onGo={go} />);
    expect(await screen.findByRole("button", { name: /Ada Test/ })).toBeInTheDocument();
    expect(screen.getByText("Your Tutor affiliate plan isn't active")).toBeInTheDocument();
    expect(screen.queryByText("Status owed")).toBeNull();
    expect(screen.queryByRole("button", { name: "Add a session" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Go to Code" }));
    expect(go).toHaveBeenCalledWith({ page: "code" });
  });

  it("marks an outside tutor's own session as missed, and asks for no status", async () => {
    data.current.sessions = [session("own")];
    calls.own.mockResolvedValue({ ok: true });
    render(<Schedule onGo={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: /Ada Test/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Ada didn't come" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark as missed" }));
    expect(await screen.findByText(/Ada missed this one/)).toBeInTheDocument();
    expect(calls.own).toHaveBeenCalledWith({ sessionId: "s1", undo: false });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByText("Status owed")).toBeNull());
    expect(screen.getByText("Didn't come")).toBeInTheDocument();
  });
});
