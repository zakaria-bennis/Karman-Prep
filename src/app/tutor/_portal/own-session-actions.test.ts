// An outside tutor's own sessions: set once or every week until the SAT, only with a student on their code,
// only near now, and canceled or written only by the tutor whose they are.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  student: vi.fn(),
  writer: vi.fn(),
  add: vi.fn(),
  cancel: vi.fn(),
  write: vi.fn(),
  dates: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/student/sat-dates", () => ({ readSatDates: m.dates }));
vi.mock("@/lib/tutor-portal/access", () => ({ tutorWriter: m.writer }));
vi.mock("@/lib/tutor-portal/code-student", () => ({ codeStudent: m.student }));
vi.mock("@/lib/tutor-portal/own-sessions", () => ({
  addOwnSessions: m.add,
  cancelOwnSession: m.cancel,
}));
vi.mock("@/lib/tutor-portal/own-status", () => ({ writeOwnStatus: m.write }));

import {
  actionAddOwnSession,
  actionCancelOwnSession,
  actionOwnStatus,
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

describe("canceling, and the status", () => {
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

  it("answers with what Zoom's transcript wrote, or nothing yet", async () => {
    m.write.mockResolvedValue("Written.");
    expect(await actionOwnStatus({ sessionId: ID })).toEqual({ ok: true, value: "Written." });
    m.write.mockRejectedValue(new Error("no"));
    expect(await actionOwnStatus({ sessionId: ID })).toEqual({ ok: true, value: null });
  });
});
