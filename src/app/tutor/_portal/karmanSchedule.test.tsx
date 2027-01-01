// @vitest-environment jsdom
// A Private session a Karman tutor has ahead: the ask to move it can be taken back, and canceling it
// says what is true of their calendar. Invented names only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({ back: vi.fn(), refresh: vi.fn() }));
const data = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: calls.refresh }) }));
vi.mock("@/lib/recordings/actions", () => ({ openRecordingAction: vi.fn() }));
vi.mock("./own-session-actions", () => ({}));
vi.mock("./booking-actions", () => ({
  actionCancelSession: vi.fn(),
  actionAskToMove: vi.fn(),
  actionTakeBackAsk: calls.back,
}));
vi.mock("./CalendarLine", () => ({ CalendarLine: () => null }));
vi.mock("./MoveSession", () => ({ MoveSession: () => null, otherWeeks: () => [] }));
vi.mock("./OwnSession", () => ({ AddSession: () => null, JoinNext: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./AttendSheet", () => ({ AttendSheet: () => null }));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => data.current,
  useStudentById: () => () => ({ id: "u1", clerkId: "c1", first: "Ada" }),
}));

import Schedule from "./Schedule";

const session = (asked?: { to: string; kept: boolean }) => {
  const start = Date.now() + 86_400_000;
  return {
    id: "b1",
    kind: "private",
    start: new Date(start).toISOString(),
    end: new Date(start + 3_600_000).toISOString(),
    minutes: 60,
    who: "Ada Test",
    studentId: "u1",
    cohortId: null,
    joinUrl: null,
    status: "scheduled",
    noteSent: false,
    marked: false,
    asked,
  };
};
const openIt = async () => {
  render(<Schedule onGo={() => {}} />);
  fireEvent.click(await screen.findByRole("button", { name: /Ada Test/ }));
};

beforeEach(() => {
  vi.clearAllMocks();
  // a Wednesday at noon, so tomorrow is this week wherever the test runs
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2027, 0, 13, 12) });
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  data.current = {
    kind: "staff",
    readOnly: false,
    students: [],
    classes: [],
    sessions: [],
    seats: null,
    setup: { calendar: true, payouts: true },
  };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("an ask to move a session", () => {
  const to = new Date(2027, 0, 15, 12).toISOString();

  it("can be taken back while Karman has not answered", async () => {
    data.current.sessions = [session({ to, kept: false })];
    calls.back.mockResolvedValue({ ok: true });
    await openIt();
    expect(screen.getByText(/You asked Karman to move it/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    await waitFor(() => expect(screen.queryByText(/You asked Karman/)).toBeNull());
    expect(calls.back).toHaveBeenCalledWith({ bookingId: "b1" });
    expect(screen.getByRole("button", { name: "Ask to move" })).toBeInTheDocument();
  });

  it("says why when Karman answered first, and reads the page again", async () => {
    data.current.sessions = [session({ to, kept: false })];
    calls.back.mockResolvedValue({ ok: false, error: "Karman answered this already." });
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    expect(await screen.findByText("Karman answered this already.")).toBeInTheDocument();
    expect(calls.refresh).toHaveBeenCalled();
  });

  it("has nothing to take back once it was left at its time", async () => {
    data.current.sessions = [session({ to, kept: true })];
    await openIt();
    expect(screen.queryByRole("button", { name: "Take it back" })).toBeNull();
  });
});

describe("canceling a session", () => {
  it("promises a time on the calendar only when one is connected", async () => {
    data.current.sessions = [session()];
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
    expect(screen.getByText(/They book a new time on your calendar/)).toBeInTheDocument();
    cleanup();
    data.current.setup = { calendar: false, payouts: true };
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
    expect(screen.getByText(/once your calendar is connected/)).toBeInTheDocument();
  });
});
