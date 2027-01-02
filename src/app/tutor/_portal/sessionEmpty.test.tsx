// @vitest-environment jsdom
// Session mode for a student who has missed nothing yet: the skills picked for the lesson are still named. It says
// it is loading while the student is read, and asks before a session with time left is ended.
// Invented names only.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const h = vi.hoisted(() => ({
  plan: [] as { skill: string; why: string; covered: boolean }[],
  loading: false,
  sessions: [] as object[],
  end: vi.fn(),
}));
vi.mock("./ended-actions", () => ({
  actionEndSession: h.end,
  actionSessionEnded: async () => null,
}));
vi.mock("server-only", () => ({}));
vi.mock("./Urgent", () => ({ Urgent: () => null, Slipping: () => null }));
vi.mock("./pause-actions", () => ({}));
vi.mock("./teach-actions", () => ({}));
vi.mock("./useConnections", () => ({ useConnections: () => ({ all: [] }) }));
vi.mock("./useFindings", () => ({
  useFindings: () => ({ students: {}, classes: {}, ready: true }),
}));
vi.mock("@/lib/tutor-portal/tasks", () => ({ tasksOf: () => [] }));
vi.mock("@/app/dashboard/student/_portal/SchedulePhoto", () => ({ default: () => null }));
vi.mock("./actions", () => ({ actionAnswerFlag: vi.fn() }));
vi.mock("./StartZoom", () => ({ StartZoom: () => null }));
vi.mock("./usePlan", () => ({ usePlan: () => [h.plan, vi.fn(), null] }));
vi.mock("./TeachQuestion", () => ({ TeachQuestion: () => null }));
vi.mock("./TeachTools", () => ({
  ToolTray: () => null,
  ToolButtons: () => null,
  useTeachTools: () => ({ layout: "wide", calcOpen: false }),
}));
vi.mock("./useStudentView", () => ({
  useStudentView: () => [
    {
      state: h.loading ? "loading" : "ready",
      view: {
        clerkId: "c1",
        first: "Ana",
        plan: h.plan,
        student: { sittings: [], days: 0 },
        examMisses: [],
        flagged: [],
        skills: [],
        brief: { queue: [] },
      },
    },
    vi.fn(),
  ],
}));
vi.mock("./tutorData", async (real) => ({
  ...(await real<typeof import("./tutorData")>()),
  useStudentById: () => () => ({ clerkId: "c1", first: "Ana" }),
  useTutor: () => ({
    kind: "staff",
    seats: null,
    unread: [],
    flags: [],
    families: [],
    students: [{ id: "u1", clerkId: "c1", name: "Ana Test", first: "Ana" }],
    classes: [],
    sessions: h.sessions,
    readOnly: false,
  }),
}));

import { unmarkDone } from "./doneToday";
import SessionLater, { fetchSession } from "./SessionLater";
import Today from "./Today";

beforeAll(async () => void (await fetchSession()));
beforeEach(() => {
  h.plan = [];
  h.loading = false;
  h.sessions = [];
  h.end.mockReset().mockResolvedValue({ ok: true, value: undefined });
  unmarkDone("ended b1");
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(cleanup);

it("names what was picked for the lesson, and not what is covered", () => {
  h.plan = [
    { skill: "Circle equations", why: "", covered: false },
    { skill: "Percentages", why: "", covered: true },
  ];
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  expect(screen.getByText(/Next lesson: Circle equations\./)).toBeInTheDocument();
  expect(screen.queryByText(/Percentages/)).toBeNull();
  expect(screen.queryByText("Nothing to go through yet")).toBeNull();
});

it("says there is nothing yet when nothing was picked", () => {
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  expect(screen.getByText("Nothing to go through yet")).toBeInTheDocument();
});

it("says it is loading while the student is read", () => {
  h.loading = true;
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
});

const booked = (id: string, who: string, from: number, to: number) => ({
  id,
  kind: "private",
  who,
  studentId: "u1",
  cohortId: null,
  start: new Date(Date.now() + from * 60_000).toISOString(),
  end: new Date(Date.now() + to * 60_000).toISOString(),
  minutes: to - from,
  status: "scheduled",
  joinUrl: null,
});

it("asks before a session with time left is ended, and Today goes on to the next", async () => {
  h.sessions = [booked("b1", "Ana Test", -50, 9.5), booked("b2", "Ben Test", 60, 120)];
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
  press("End session");
  expect(go).not.toHaveBeenCalled();
  const box = screen.getByRole("dialog", { name: "End this session?" });
  expect(box).toHaveTextContent("10 min left.");
  // on the question, so a second Enter ends nothing
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "End this session?" })).toHaveFocus()
  );
  press("Keep going");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  press("End session");
  fireEvent.click(screen.getAllByRole("button", { name: "End session" }).at(-1)!);
  await waitFor(() =>
    expect(go).toHaveBeenCalledWith({
      page: "chat",
      view: "statuses",
      status: "b1",
      reviewed: 0,
    })
  );
  // over for the student and the parents too
  expect(h.end).toHaveBeenCalledExactlyOnceWith({ bookingId: "b1" });
  cleanup();
  render(<Today onGo={vi.fn()} />);
  expect(await screen.findByRole("region", { name: "Next: Ben Test" })).toBeInTheDocument();
  expect(screen.queryByText("Ana Test")).toBeNull();
});

it("stays in a session whose end did not save, and says so", async () => {
  h.sessions = [booked("b1", "Ana Test", -5, 55)];
  h.end.mockRejectedValue(new Error("offline"));
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: "End session" }));
  fireEvent.click(screen.getAllByRole("button", { name: "End session" }).at(-1)!);
  expect(await screen.findByText("That didn't save. Check the connection.")).toBeInTheDocument();
  expect(go).not.toHaveBeenCalled();
  expect(window.localStorage.getItem("karman-tutor-done")).toBeNull();
});

it("ends one whose hour is over at once", () => {
  h.sessions = [booked("b1", "Ana Test", -70, -10)];
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: "End session" }));
  expect(go).toHaveBeenCalledOnce();
});

it("only leaves a session that has not begun: nothing is ended, and no status opens", () => {
  h.sessions = [booked("b1", "Ana Test", 7 * 24 * 60, 7 * 24 * 60 + 60)];
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  expect(screen.queryByRole("button", { name: "End session" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(go).toHaveBeenCalledExactlyOnceWith({ student: "c1" });
  expect(window.localStorage.getItem("karman-tutor-done")).toBeNull();
});

it("ends one begun some minutes before its time, once it is asked", async () => {
  h.sessions = [booked("b1", "Ana Test", 9, 69)];
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: "End session" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("It hasn't started yet.");
  fireEvent.click(screen.getAllByRole("button", { name: "End session" }).at(-1)!);
  await waitFor(() => expect(go).toHaveBeenCalledWith(expect.objectContaining({ status: "b1" })));
});

it("says when an ended session ended, offers to open it again, and ends nothing", () => {
  const s = booked("b1", "Ana Test", -30, 30);
  const end = new Date(Date.now() - 20 * 60_000);
  h.sessions = [{ ...s, end: end.toISOString() }];
  const go = vi.fn();
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={go} />);
  const at = end.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  expect(document.body.textContent!.replace(/\s/g, " ")).toContain(
    `This session ended at ${at.replace(/\s/g, " ")}. Start on Zoom opens it again.`
  );
  expect(screen.queryByRole("button", { name: "End session" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
  expect(go).toHaveBeenCalledExactlyOnceWith({ student: "c1" });
  expect(h.end).not.toHaveBeenCalled();
  cleanup();
  // ended here, and the time it was booked for has gone too
  h.sessions = [booked("b9", "Ana Test", -70, -10)];
  render(<SessionLater clerkId="c1" bookingId="b9" onGo={go} />);
  fireEvent.click(screen.getByRole("button", { name: "End session" }));
  expect(screen.getByText("This session has ended.")).toBeInTheDocument();
});

it("says which day a session to come is on", () => {
  h.sessions = [booked("b1", "Ana Test", 2 * 24 * 60, 2 * 24 * 60 + 60)];
  render(<SessionLater clerkId="c1" bookingId="b1" onGo={vi.fn()} />);
  const day = new Date(Date.now() + 48 * 3_600_000).toLocaleDateString("en-US", {
    weekday: "long",
  });
  expect(screen.getByRole("heading", { name: new RegExp(`^Session, ${day} at`) })).toBeVisible();
});
