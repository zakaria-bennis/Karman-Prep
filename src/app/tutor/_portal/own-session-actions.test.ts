// An outside tutor's own sessions: set once or every week until the SAT, only with a student on their code,
// only near now, and canceled only by the tutor whose they are.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  student: vi.fn(),
  writer: vi.fn(),
  add: vi.fn(),
  cancel: vi.fn(),
  dates: vi.fn(),
  byId: vi.fn(),
  clerk: vi.fn(),
  move: vi.fn(),
  soon: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: m.dates }));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorWriter: m.writer, clerkIdOf: m.clerk }));
vi.mock("@/lib/tutor-portal/code-student", () => ({ codeStudent: m.student }));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({
  addOwnSessions: m.add,
  cancelOwnSession: m.cancel,
  ownSessionById: m.byId,
}));
vi.mock("@/lib/tutor-calendar/connection", () => ({ calendarSoon: m.soon }));
vi.mock("@/lib/tutor-portal/own-session-move", () => ({ moveOwnSessions: m.move }));

import {
  actionAddOwnSession,
  actionCancelOwnSession,
  actionMoveOwnSession,
} from "./own-session-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const caller = { kind: "affiliate", userId: "u-priya", name: "Priya Shah", zone: "UTC" };
const DAY = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();
const add = (more = {}) =>
  actionAddOwnSession({
    studentClerkId: "c-leo",
    start: inDays(1),
    minutes: 60,
    weekly: false,
    ...more,
  });

beforeEach(() => {
  vi.clearAllMocks();
  m.student.mockResolvedValue({ caller, studentUserId: "u-leo" });
  m.writer.mockResolvedValue(caller);
  m.dates.mockResolvedValue({ chosen: [] });
  m.add.mockResolvedValue(1);
  m.cancel.mockResolvedValue(true);
  m.clerk.mockResolvedValue("c-leo");
  m.move.mockResolvedValue({ moved: 1, zoomLate: false });
});

describe("adding a session", () => {
  it("adds one, or one a week until the student's SAT", async () => {
    expect(await add()).toEqual({ ok: true, value: 1 });
    expect(m.add.mock.calls[0][3]).toBe(1);
    m.dates.mockResolvedValue({ chosen: [inDays(24).slice(0, 10)] });
    await add({ weekly: true });
    expect(m.add.mock.calls[1][3]).toBe(4);
  });

  it("refuses a student who isn't on the code, a far day and a wrong length", async () => {
    expect((await add({ start: inDays(-20) })).ok).toBe(false);
    expect((await add({ minutes: 5 })).ok).toBe(false);
    m.student.mockResolvedValue("This student isn't on your code.");
    expect(await add()).toEqual({ ok: false, error: "This student isn't on your code." });
    expect(m.add).not.toHaveBeenCalled();
  });

  it("says so when there is one at that time already, or it wasn't saved", async () => {
    m.add.mockResolvedValue(0);
    expect(await add()).toEqual({ ok: false, error: "You already have a session then." });
    m.add.mockResolvedValue(null);
    expect((await add()).ok).toBe(false);
  });
});

describe("canceling", () => {
  it("cancels only the tutor's own", async () => {
    expect((await actionCancelOwnSession({ sessionId: ID })).ok).toBe(true);
    expect(m.cancel).toHaveBeenCalledWith("u-priya", ID);
    m.cancel.mockResolvedValue(false);
    expect((await actionCancelOwnSession({ sessionId: ID })).ok).toBe(false);
    m.writer.mockResolvedValue("You are viewing as this tutor.");
    m.cancel.mockClear();
    expect((await actionCancelOwnSession({ sessionId: ID })).ok).toBe(false);
    expect(m.cancel).not.toHaveBeenCalled();
  });
});

describe("moving", () => {
  const start = inDays(3);
  const held = { id: ID, studentId: "u-leo", start, minutes: 60, sent: false };
  const move = (more = {}) =>
    actionMoveOwnSession({
      sessionId: ID,
      from: start,
      start: inDays(4),
      following: false,
      ...more,
    });
  beforeEach(() => m.byId.mockResolvedValue(held));

  it("moves one, or the weeks after too", async () => {
    expect(await move()).toEqual({ ok: true, value: { moved: 1, zoomLate: false } });
    expect(m.move.mock.calls[0][3]).toBe(false);
    await move({ following: true });
    expect(m.move.mock.calls[1][3]).toBe(true);
  });

  it("refuses a time that has passed, is too far or is the same", async () => {
    for (const to of [inDays(-1), inDays(400), start])
      expect((await move({ start: to })).ok).toBe(false);
    expect(m.move).not.toHaveBeenCalled();
  });

  it("refuses one already held, already reported on, or changed on another tab", async () => {
    m.byId.mockResolvedValue({ ...held, start: inDays(-1) });
    expect(await move()).toEqual({ ok: false, error: "This session was already held." });
    m.byId.mockResolvedValue({ ...held, sent: true });
    expect((await move()).ok).toBe(false);
    m.byId.mockResolvedValue({ ...held, start: inDays(5) });
    expect((await move()).ok).toBe(false);
    m.byId.mockResolvedValue(null); // canceled, or another tutor's
    expect((await move()).ok).toBe(false);
    expect(m.move).not.toHaveBeenCalled();
  });

  it("refuses an admin who is viewing, a student who left the code and a plan that is off", async () => {
    m.writer.mockResolvedValue("You're viewing as this tutor, so nothing can be changed.");
    expect((await move()).ok).toBe(false);
    m.writer.mockResolvedValue(caller);
    for (const why of ["This student isn't on your code.", "Your tutor plan isn't active."]) {
      m.student.mockResolvedValue(why);
      expect(await move()).toEqual({ ok: false, error: why });
    }
    expect(m.move).not.toHaveBeenCalled();
  });

  it("says why nothing moved", async () => {
    for (const why of ["changed", "clash", "failed"]) {
      m.move.mockResolvedValue(why);
      const r = await move();
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error.length).toBeGreaterThan(10);
    }
  });
});

it("brings the tutor's own calendar up to date after each change that was saved, and no other", async () => {
  const start = inDays(3);
  m.byId.mockResolvedValue({ id: ID, studentId: "u-leo", start, minutes: 60, sent: false });
  const all = [
    () => add(),
    () => actionMoveOwnSession({ sessionId: ID, from: start, start: inDays(4), following: false }),
    () => actionCancelOwnSession({ sessionId: ID }),
  ];
  for (const act of all) await act();
  expect(m.soon.mock.calls).toEqual([["u-priya"], ["u-priya"], ["u-priya"]]);
  m.soon.mockClear();
  m.add.mockResolvedValue(0);
  m.move.mockResolvedValue("clash");
  m.cancel.mockResolvedValue(false);
  for (const act of all) await act();
  expect(m.soon).not.toHaveBeenCalled();
});
