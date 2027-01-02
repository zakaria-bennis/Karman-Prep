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
  clash: vi.fn(),
  moveClash: vi.fn(),
  name: vi.fn(),
  soon: vi.fn(),
  tell: vi.fn(),
  mails: vi.fn(),
}));
vi.mock("@/lib/tutor-calendar/connection", () => ({ calendarSoon: m.soon }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: m.dates }));
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorWriter: m.writer,
  clerkIdOf: m.clerk,
  fullNameOf: m.name,
}));
vi.mock("@/lib/tutor-portal/code-student", () => ({ codeStudent: m.student }));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({
  addOwnSessions: m.add,
  ownSessionById: m.byId,
  ownSessionClash: m.clash,
}));
vi.mock("@/lib/tutor-portal/own-session-told", () => ({ tellMoved: m.tell }));
vi.mock("@/lib/tutor-portal/own-session-mails", () => ({ ownMailsFor: m.mails }));
vi.mock("@/lib/tutor-portal/own-session-move", () => ({
  cancelOwnSessions: m.cancel,
  moveOwnSessions: m.move,
  moveClash: m.moveClash,
}));

import {
  actionAddOwnSession,
  actionCancelOwnSession,
  actionMoveOwnSession,
  actionOwnMails,
  actionOwnSessionFits,
} from "./own-session-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const caller = { kind: "affiliate", userId: "u-priya", name: "Priya Shah", zone: "UTC" };
const DAY = 86_400_000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();
const adding = (more = {}) => ({
  studentClerkId: "c-leo",
  start: inDays(1),
  minutes: 60,
  weekly: false,
  zone: "UTC",
  ...more,
});
const add = (more = {}) => actionAddOwnSession(adding(more));
/** What a time picked runs into: Mia, from 5 to 6 PM in ten days. */
const day = inDays(10).slice(0, 10);
const clash = {
  on: `${day}T17:30:00.000Z`,
  start: `${day}T17:00:00.000Z`,
  end: `${day}T18:00:00.000Z`,
  student: "u-mia",
};
const TAKEN = "You teach Mia Park from 5:00 to 6:00 PM that day. Pick another time.";

beforeEach(() => {
  vi.clearAllMocks();
  m.student.mockResolvedValue({ caller, studentUserId: "u-leo" });
  m.writer.mockResolvedValue(caller);
  m.dates.mockResolvedValue({ chosen: [] });
  m.add.mockResolvedValue(1);
  m.cancel.mockResolvedValue([ID]);
  m.clerk.mockResolvedValue("c-leo");
  m.tell.mockResolvedValue({ student: true, parents: "sent" });
  m.move.mockResolvedValue({ ids: [ID], zoomLate: false });
  m.name.mockResolvedValue("Mia Park");
  m.clash.mockResolvedValue(null);
  m.moveClash.mockResolvedValue(null);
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

  it("says who is taught then, both as the time is picked and as it is saved", async () => {
    m.clash.mockResolvedValue(clash);
    expect(await actionOwnSessionFits({ add: adding({ start: clash.on }) })).toBe(TAKEN);
    expect(m.add).not.toHaveBeenCalled();
    m.add.mockResolvedValue({ clash });
    expect(await add({ start: clash.on })).toEqual({ ok: false, error: TAKEN });
    m.add.mockResolvedValue(null);
    expect((await add()).ok).toBe(false);
  });

  it("sets the weeks after by the hour that was picked, when the clocks skip it on the first day", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-03-01T12:00:00Z") });
    const night = { start: "2027-03-14T08:30:00.000Z", zone: "America/Chicago", weekly: true };
    try {
      await add({ ...night, picked: "02:30" });
      expect(m.add.mock.calls[0][2]).toMatchObject({ start: night.start, picked: "02:30" });
      m.clash.mockResolvedValue(null);
      await actionOwnSessionFits({ add: adding({ ...night, picked: "02:30" }) });
      expect(m.clash.mock.lastCall![1][1]).toBe("2027-03-21T07:30:00.000Z");
    } finally {
      vi.useRealTimers();
    }
    expect((await add({ picked: "soon" })).ok).toBe(false);
  });

  it("answers nothing for a time that fits, and asks about every week", async () => {
    expect(await actionOwnSessionFits({ add: adding({ weekly: true }) })).toBeNull();
    expect(m.clash.mock.calls[0][1]).toHaveLength(8);
  });
});

describe("canceling", () => {
  it("cancels only the tutor's own", async () => {
    const held = { id: ID, studentId: "u-leo", start: inDays(3), minutes: 60 };
    const one = { sessionId: ID, from: held.start, count: 1, following: false, zone: "UTC" };
    m.byId.mockResolvedValue(held);
    expect(await actionCancelOwnSession(one)).toEqual({ ok: true, value: [ID] });
    expect(m.byId).toHaveBeenCalledWith("u-priya", ID);
    expect(m.cancel).toHaveBeenCalledWith(expect.objectContaining({ zone: "UTC" }), held, false, 1);
    await actionCancelOwnSession({ ...one, count: 2, following: true });
    expect(m.cancel.mock.lastCall![2]).toBe(true);
    m.cancel.mockResolvedValue("failed");
    expect((await actionCancelOwnSession(one)).ok).toBe(false);
    m.byId.mockResolvedValue(null);
    m.cancel.mockClear();
    expect((await actionCancelOwnSession(one)).ok).toBe(false);
    expect(m.cancel).not.toHaveBeenCalled();
    m.writer.mockResolvedValue("You are viewing as this tutor.");
    m.cancel.mockClear();
    expect((await actionCancelOwnSession(one)).ok).toBe(false);
    expect(m.cancel).not.toHaveBeenCalled();
  });

  it("refuses with a plain line when the time or the count is not what was shown", async () => {
    const start = inDays(3);
    m.byId.mockResolvedValue({ id: ID, studentId: "u-leo", start, minutes: 60 });
    const one = { sessionId: ID, from: start, count: 3, following: true, zone: "UTC" };
    const error = "This session has changed. Close this and look at your Schedule again.";
    expect(await actionCancelOwnSession({ ...one, from: inDays(2) })).toEqual({ ok: false, error });
    expect(m.cancel).not.toHaveBeenCalled();
    m.cancel.mockResolvedValue("changed");
    expect(await actionCancelOwnSession(one)).toEqual({ ok: false, error });
    expect(m.cancel.mock.lastCall![3]).toBe(3);
    expect(m.soon).not.toHaveBeenCalled();
  });

  it("never takes the later weeks of a session that has started, only the session itself", async () => {
    const start = inDays(-15);
    m.byId.mockResolvedValue({ id: ID, studentId: "u-leo", start, minutes: 60 });
    const one = { sessionId: ID, from: start, count: 2, following: true, zone: "UTC" };
    expect(await actionCancelOwnSession(one)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/already started/),
    });
    expect(m.cancel).not.toHaveBeenCalled();
    expect((await actionCancelOwnSession({ ...one, count: 1, following: false })).ok).toBe(true);
  });
});

describe("moving", () => {
  const start = inDays(3);
  const held = { id: ID, studentId: "u-leo", start, minutes: 60, sent: false };
  const moving = (more = {}) => ({
    sessionId: ID,
    from: start,
    start: inDays(4),
    following: false,
    zone: "UTC",
    ...more,
  });
  const move = (more = {}) => actionMoveOwnSession(moving(more));
  beforeEach(() => m.byId.mockResolvedValue(held));

  it("moves one, or the weeks after too", async () => {
    expect(await move()).toEqual({
      ok: true,
      value: { moved: 1, zoomLate: false, told: { student: true, parents: "sent" } },
    });
    expect(m.tell).toHaveBeenCalledWith(
      expect.objectContaining({ studentUserId: "u-leo", from: start, sessionIds: [ID] })
    );
    expect(m.move.mock.calls[0][3]).toBe(false);
    await move({ following: true, picked: "02:30" });
    expect(m.move.mock.calls[1].slice(3)).toEqual([true, "02:30"]);
    await actionOwnSessionFits({ move: moving({ following: true, picked: "02:30" }) });
    expect(m.moveClash.mock.lastCall!.slice(3)).toEqual([true, "02:30"]);
  });

  it("refuses a time that has passed, is too far or is the same", async () => {
    for (const to of [inDays(-1), inDays(400), start])
      expect((await move({ start: to })).ok).toBe(false);
    expect(m.move).not.toHaveBeenCalled();
  });

  it("refuses one already held, already reported on, or changed on another tab", async () => {
    m.byId.mockResolvedValue({ ...held, start: inDays(-1) });
    expect(await move()).toEqual({
      ok: false,
      error: "This session has already started, so it can't be moved.",
    });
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
    for (const why of [
      "This student isn't on your code.",
      "Your Tutor affiliate plan isn't active.",
    ]) {
      m.student.mockResolvedValue(why);
      expect(await move()).toEqual({ ok: false, error: why });
    }
    expect(m.move).not.toHaveBeenCalled();
  });

  it("says why nothing moved", async () => {
    for (const why of ["changed", "failed"]) {
      m.move.mockResolvedValue(why);
      const r = await move();
      expect(r.ok).toBe(false);
      expect(!r.ok && r.error.length).toBeGreaterThan(10);
    }
    m.move.mockResolvedValue({ clash });
    expect(await move({ start: clash.on })).toEqual({ ok: false, error: TAKEN });
  });

  it("says so as the time is picked, and moves nothing", async () => {
    m.moveClash.mockResolvedValue(clash);
    expect(await actionOwnSessionFits({ move: moving({ start: clash.on }) })).toBe(TAKEN);
    m.moveClash.mockResolvedValue(null);
    expect(await actionOwnSessionFits({ move: moving() })).toBeNull();
    expect(await actionOwnSessionFits({ move: moving({ start: inDays(-1) }) })).toMatch(/passed/);
    expect(m.move).not.toHaveBeenCalled();
  });
});

it("brings the tutor's own calendar up to date after each change that was saved, and no other", async () => {
  const start = inDays(3);
  m.byId.mockResolvedValue({ id: ID, studentId: "u-leo", start, minutes: 60, sent: false });
  const all = [
    () => add(),
    () =>
      actionMoveOwnSession({
        sessionId: ID,
        from: start,
        start: inDays(4),
        following: false,
        zone: "UTC",
      }),
    () =>
      actionCancelOwnSession({
        sessionId: ID,
        from: start,
        count: 1,
        following: false,
        zone: "UTC",
      }),
  ];
  for (const act of all) await act();
  expect(m.soon.mock.calls).toEqual([["u-priya"], ["u-priya"], ["u-priya"]]);
  m.soon.mockClear();
  m.add.mockResolvedValue({ clash });
  m.move.mockResolvedValue({ clash });
  m.cancel.mockResolvedValue("changed");
  for (const act of all) await act();
  expect(m.soon).not.toHaveBeenCalled();
});

it("says who is emailed only about a student on the tutor's code", async () => {
  const is = { added: { student: true, parents: "none" } };
  m.mails.mockResolvedValue(is);
  m.student.mockResolvedValue({ caller, studentUserId: "u-leo" });
  expect(await actionOwnMails({ studentClerkId: "c-leo" })).toEqual({ ok: true, value: is });
  expect(m.mails).toHaveBeenCalledWith("u-priya", "u-leo");
  m.mails.mockClear();
  m.student.mockResolvedValue("This student isn't on your code.");
  expect((await actionOwnMails({ studentClerkId: "c-mia" })).ok).toBe(false);
  expect((await actionOwnMails({ studentClerkId: "" })).ok).toBe(false);
  expect(m.mails).not.toHaveBeenCalled();
});
