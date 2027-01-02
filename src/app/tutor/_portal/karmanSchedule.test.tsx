// @vitest-environment jsdom
// A Private session a Karman tutor has ahead: the ask to move it can be taken back, and canceling it
// says what is true of their calendar. Invented names only.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const calls = vi.hoisted(() => ({ back: vi.fn(), refresh: vi.fn(), start: vi.fn() }));
const data = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("./useQuietRefresh", () => ({ useQuietRefresh: () => calls.refresh }));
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
vi.mock("./status-actions", () => ({ actionStartLink: calls.start }));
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
    calls.back.mockResolvedValue({ ok: true, value: "back" });
    await openIt();
    expect(screen.getByText(/You asked an admin to move it/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    await waitFor(() => expect(screen.queryByText(/You asked an admin/)).toBeNull());
    expect(calls.back).toHaveBeenCalledWith({ bookingId: "b1", to });
    expect(screen.getByRole("button", { name: "Ask to move" })).toBeInTheDocument();
  });

  it("says so when it was taken back in another window, and asks nothing more", async () => {
    data.current.sessions = [session({ to, kept: false })];
    calls.back.mockResolvedValue({ ok: true, value: "already" });
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    expect(await screen.findByText("You already took this back.")).toBeInTheDocument();
    expect(screen.queryByText(/You asked an admin/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Take it back" })).toBeNull();
  });

  it("says why when an admin answered first, and reads the page again", async () => {
    data.current.sessions = [session({ to, kept: false })];
    calls.back.mockResolvedValue({ ok: false, error: "An admin answered this already." });
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Take it back" }));
    expect(await screen.findByText("An admin answered this already.")).toBeInTheDocument();
    expect(calls.refresh).toHaveBeenCalled();
  });

  it("has nothing to take back once it was left at its time", async () => {
    data.current.sessions = [session({ to, kept: true })];
    await openIt();
    expect(screen.queryByRole("button", { name: "Take it back" })).toBeNull();
  });
});

describe("a session its tutor ended", () => {
  const MIN = 60_000;
  const ended = (ago: number) => {
    const start = Date.now() - ago * MIN;
    return { ...session(), start: new Date(start).toISOString(), end: at(start + 20 * MIN) };
  };
  const at = (ms: number) => new Date(ms).toISOString();
  const go = () => screen.queryByRole("button", { name: "Start on Zoom" });

  it("can be started again until the end it was booked for", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue({ location: {} } as never);
    calls.start.mockResolvedValue({ ok: true, value: "https://zoom.us/j/1" });
    data.current.sessions = [ended(30)];
    await openIt();
    fireEvent.click(go()!);
    await waitFor(() => expect(calls.refresh).toHaveBeenCalledOnce());
    expect(calls.start).toHaveBeenCalledWith({ bookingId: "b1" });
    open.mockRestore();
  });

  it("is over after that, and when it wasn't held", async () => {
    data.current.sessions = [ended(61)];
    await openIt();
    expect(go()).toBeNull();
    cleanup();
    data.current.sessions = [{ ...ended(30), status: "not_held" }];
    await openIt();
    expect(go()).toBeNull();
  });
});

describe("canceling a session", () => {
  it("promises the email to no parent who isn't connected", async () => {
    data.current.sessions = [session()];
    await openIt();
    fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
    expect(screen.getByText(/^Ada and any connected parents get an email/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep session" }));
    fireEvent.click(screen.getByRole("button", { name: "Ask to move" }));
    expect(screen.getByText(/then Ada and any connected parents get/)).toBeInTheDocument();
  });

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

it("says of a class that is over when an admin is checking it, and asks for nothing", async () => {
  const start = Date.now() - 86_400_000;
  data.current = {
    ...(data.current as object),
    sessions: [
      {
        ...session(),
        ...{ kind: "class", who: "Saturday class", studentId: null, cohortId: "c1" },
        ...{ start: new Date(start).toISOString(), end: new Date(start + 3_600_000).toISOString() },
        stand: "checking",
      },
    ],
  };
  render(<Schedule onGo={() => {}} />);
  const slot = await screen.findByRole("button", { name: /Saturday class/ });
  expect(slot).toHaveTextContent("An admin is checking this");
  fireEvent.click(slot);
  expect(await screen.findByText("An admin is checking this.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /attendance/i })).toBeNull();
});

it("the box read aloud says what it is for, and with whom", async () => {
  data.current.sessions = [session()];
  await openIt();
  const named = (name: string) => {
    const box = screen.getByRole("dialog", { name });
    // the keyboard comes to its title when a step opens
    expect(within(box).getByRole("heading", { level: 2, name })).toHaveTextContent(/^Ada Test$/);
  };
  named("Session with Ada Test");
  fireEvent.click(screen.getByRole("button", { name: "Ask to move" }));
  named("Ask to move session with Ada Test");
  fireEvent.click(screen.getByRole("button", { name: "Go back" }));
  named("Session with Ada Test");
  fireEvent.click(screen.getByRole("button", { name: "Cancel session" }));
  named("Cancel session with Ada Test");
});
