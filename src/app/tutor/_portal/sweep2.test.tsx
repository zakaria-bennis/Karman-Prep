// @vitest-environment jsdom
// The tutor sweep's second fixes (2026-12-09): a session of a student no longer on the roster reads
// but does not press, the class page offers Try again when it didn't open, and a tutor with no
// students yet sees the Students page's empty state on Today, not three zeros.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const calls = vi.hoisted(() => ({ classView: vi.fn(), seeWarning: vi.fn() }));
const tutor = vi.hoisted(() => ({
  readOnly: false,
  students: [{ id: "u1", clerkId: "c1", first: "Maya" }] as unknown[],
  sessions: [] as unknown[],
  flags: [] as unknown[],
  classes: [] as unknown[],
  unread: [] as unknown[],
  chatMarks: [] as unknown[],
  setup: null,
}));
vi.mock("./ended-actions", () => ({ actionSessionEnded: async () => null }));
vi.mock("../affiliate-actions", () => ({}));
vi.mock("./connection-actions", () => ({
  actionCheckConnections: vi.fn(async () => ({ ok: false })),
  actionAppleLink: vi.fn(),
}));
vi.mock("./actions", () => ({
  actionClassView: calls.classView,
  actionAssign: vi.fn(),
  actionAssignClass: vi.fn(),
}));
vi.mock("./teach-actions", () => ({ actionSaveAttendance: vi.fn() }));
vi.mock("./pause-actions", () => ({ actionSeeWarning: calls.seeWarning }));
vi.mock("./plan-actions", () => ({ actionSavePlan: vi.fn() }));
vi.mock("./own-session-actions", () => ({
  actionAddOwnSession: vi.fn(),
  actionCancelOwnSession: vi.fn(),
}));
vi.mock("./NextBanner", () => ({ NextBanner: () => null }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("@/app/dashboard/student/_portal/Where", () => ({
  Where: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useTutor: () => tutor,
  useStudentById: () => (id: string | null) =>
    id === "u1" ? { id: "u1", clerkId: "c1", first: "Maya" } : undefined,
}));

import Today from "./Today";
import { SessionRow, restOfToday } from "./TodaySessions";
import ClassPage from "./ClassPage";

afterEach(cleanup);

const session = (studentId: string) => ({
  id: "b1",
  kind: "private" as const,
  who: "Sam Lee",
  studentId,
  cohortId: null,
  start: "2026-12-10T16:00:00Z",
  end: "2026-12-10T17:00:00Z",
  status: "scheduled",
  minutes: 60,
  noteSent: false,
  joinUrl: null,
});

describe("a session row", () => {
  it("opens the student's page for a student on the roster", () => {
    const go = vi.fn();
    render(<SessionRow of={session("u1") as never} onGo={go} />);
    fireEvent.click(screen.getAllByRole("button")[0]);
    expect(go).toHaveBeenCalledWith({ student: "c1" });
  });

  it("reads but does not press for a student no longer on the roster", () => {
    const go = vi.fn();
    render(<SessionRow of={session("gone") as never} onGo={go} />);
    expect(screen.getAllByRole("button")[0]).toBeDisabled();
  });

  it("joins at its right, and with no link yet says so and opens where to add it", () => {
    const go = vi.fn();
    const url = "https://zoom.example/j/1";
    const { unmount } = render(
      <SessionRow of={{ ...session("u1"), kind: "own", joinUrl: url } as never} onGo={go} />
    );
    expect(screen.getByRole("link", { name: /^Join,/ })).toHaveAttribute("href", url);
    unmount();
    render(<SessionRow of={{ ...session("u1"), kind: "own" } as never} onGo={go} />);
    fireEvent.click(screen.getByRole("button", { name: /^Add link/ }));
    expect(go).toHaveBeenCalledWith({ page: "account" });
  });

  it("lists the rest of today's: not the next one, nothing over, canceled or on another day", () => {
    const now = new Date(2026, 11, 30, 12).getTime();
    const at = (id: string, h: number, status = "scheduled") =>
      ({
        id,
        start: new Date(now + h * 3_600_000).toISOString(),
        end: new Date(now + (h + 1) * 3_600_000).toISOString(),
        status,
      }) as never;
    const day = [at("over", -3), at("on now", -0.5), at("a", 1), at("no", 2, "cancelled")];
    const all = [...day, at("b", 7), at("tomorrow", 24)];
    const ids = (next: never, when = now) => restOfToday(all, next, when).map((s) => s.id);
    expect(ids(all[1])).toEqual(["a", "b"]);
    // it has ended: the next one is on the banner, and no longer here
    expect(ids(all[2], now + 45 * 60_000)).toEqual(["b"]);
  });
});

describe("the class page", () => {
  it("offers Try again when it didn't open, and loads again", async () => {
    calls.classView.mockResolvedValueOnce({ ok: false, error: "This class isn't one of yours." });
    calls.classView.mockReturnValueOnce(new Promise(() => {}));
    render(<ClassPage cohortId="c-1" onGo={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(calls.classView).toHaveBeenCalledTimes(2);
  });

  it("goes on to the first class Show all brings, as the button goes", async () => {
    const ana = { id: "u1", clerkId: "c1", name: "Ana Test", first: "Ana", week: 0, needs: null };
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
    calls.classView.mockReset().mockResolvedValue({
      ok: true,
      value: {
        id: "c-1",
        name: "Saturday class",
        members: [{ ...ana, joinedAt: day(90), slip: null }],
        // oldest first, a week apart
        sessions: [6, 5, 4, 3, 2, 1].map((w) => ({
          id: `k${w}`,
          start: day(w * 7),
          end: day(w * 7),
          marks: {},
        })),
        teach: [],
        work: [],
        plan: [],
        spread: null,
      },
    });
    render(<ClassPage cohortId="c-1" onGo={() => {}} />);
    fireEvent.click(await screen.findByRole("button", { name: "Show all 6" }));
    const rows = screen.getAllByRole("button", { name: /: take attendance$/ });
    expect(rows).toHaveLength(6);
    expect(rows[4]).toHaveFocus();
  });
});

describe("Today for a brand-new tutor", () => {
  it("shows the Students empty state, not a list of nothing", async () => {
    tutor.students = [];
    render(<Today onGo={() => {}} />);
    expect(await screen.findByText("No students yet")).toBeInTheDocument();
    expect(screen.queryByText("Slipping")).not.toBeInTheDocument();
    tutor.students = [{ id: "u1", clerkId: "c1", first: "Maya" }];
  });
});

describe("a student's chats on Today", () => {
  afterEach(() => {
    tutor.chatMarks = [];
    window.localStorage.clear();
  });

  it("a pause opens their page, and stays until it ends", async () => {
    tutor.chatMarks = [{ studentId: "u1", kind: "paused", at: "a", reason: "integrity" }];
    const go = vi.fn();
    render(<Today onGo={go} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open: Maya's chats are paused" }));
    expect(go).toHaveBeenCalledWith({ student: "c1" });
    expect(screen.getByText("Maya's chats are paused")).toBeInTheDocument();
  });

  it("a warning is put away with Got it, and stays when that did not save", async () => {
    tutor.chatMarks = [{ studentId: "u1", kind: "warned", at: "a" }];
    calls.seeWarning.mockRejectedValueOnce(new Error("offline"));
    render(<Today onGo={() => {}} />);
    const press = () =>
      fireEvent.click(screen.getByRole("button", { name: "Got it: Maya was warned in chat" }));
    await screen.findByText("Maya was warned in chat");
    press();
    expect(await screen.findByRole("alert")).toHaveTextContent("That didn't save. Try again.");
    calls.seeWarning.mockResolvedValueOnce({ ok: true, value: undefined });
    press();
    await waitFor(() => expect(screen.queryByText("Maya was warned in chat")).toBeNull());
    expect(calls.seeWarning).toHaveBeenLastCalledWith({ clerkId: "c1", at: "a" });
  });
});

it("Today has a line for a workshop that waits for the tutor's word, which opens Pay", async () => {
  const row = {
    ...{ id: "w1", bookingId: null, who: "Workshop: Essays", hours: 1, amount: null },
    ...{ start: new Date(2026, 11, 3, 16).toISOString(), step: "none", missed: false },
  };
  Object.assign(tutor, { pay: { rate: 50, payouts: null, rows: [{ ...row, sayHeld: true }] } });
  const go = vi.fn();
  render(<Today onGo={go} />);
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Open: Say your workshop was held, Workshop: Essays, Dec 3",
    })
  );
  expect(go).toHaveBeenCalledWith({ page: "pay" });
  Object.assign(tutor, { pay: null });
});
