// Every refusal of the tutor portal's actions: signed out, viewing as someone else, not this
// tutor's student, class or session, a lapsed affiliate plan, and bad input. Nothing is written in
// any of these cases.
import { beforeEach, describe, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => ({ hw: null as unknown }));
const writes = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), upsert: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => {
  const chain: Record<string, unknown> = {};
  const self = () => chain;
  for (const k of [
    "select",
    "eq",
    "neq",
    "is",
    "in",
    "order",
    "limit",
    "like",
    "not",
    "gte",
    "lte",
  ])
    chain[k] = vi.fn(self);
  chain.maybeSingle = vi.fn(async () => ({ data: rows.hw, error: null }));
  chain.insert = (...a: unknown[]) => (writes.insert(...a), Promise.resolve({ error: null }));
  chain.update = (...a: unknown[]) => (writes.update(...a), chain);
  chain.upsert = (...a: unknown[]) => (writes.upsert(...a), Promise.resolve({ error: null }));
  return { createAdminClient: () => ({ from: () => chain }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  tutorWriter: vi.fn(),
  userIdOf: vi.fn(async () => null),
  mayTeach: vi.fn(),
  teachable: vi.fn(),
  leadsClass: vi.fn(),
  ownsBooking: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/assign", () => ({
  assignPeople: vi.fn(),
  loadAssignView: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/student/sat-dates", () => ({ MAX_SAT_DATES: 8, saveSatDates: vi.fn() }));
vi.mock("@/lib/student/keep-pro-open", () => ({ keepProOpen: vi.fn(async () => ({ ok: true })) }));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));

import {
  leadsClass,
  mayTeach,
  ownsBooking,
  tutorCaller,
  tutorWriter,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { keepProOpen } from "@/lib/student/keep-pro-open";
import { saveSatDates } from "@/lib/student/sat-dates";
import { loadClassView } from "@/lib/tutor-portal/class";
import { loadStudentView } from "@/lib/tutor-portal/student";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import {
  actionAnswerFlag,
  actionAssign,
  actionAssignClass,
  actionCancelHomework,
  actionClassView,
  actionStudentView,
} from "./actions";
import {
  actionKeepPro,
  actionSaveAttendance,
  actionSaveNote,
  actionSaveStudentDates,
} from "./teach-actions";

const ID = "11111111-1111-4111-8111-111111111111";
const ID2 = "22222222-2222-4222-8222-222222222222";
const SKILL = "rw-main-idea";
const tutor: TutorCaller = {
  clerkId: "tutor",
  userId: ID2,
  role: "tutor",
  kind: "staff",
  first: "David",
  name: "David Cole",
  email: null,
  readOnly: false,
  zone: "America/Chicago",
};
const later = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(tutorCaller).mockResolvedValue(tutor);
  vi.mocked(tutorWriter).mockResolvedValue(tutor);
  vi.mocked(mayTeach).mockResolvedValue(false);
  vi.mocked(leadsClass).mockResolvedValue(false);
  vi.mocked(ownsBooking).mockResolvedValue(null);
});

const nothingWritten = () => {
  expect(writes.insert).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.upsert).not.toHaveBeenCalled();
};

describe("refusals", () => {
  it("refuses everyone who is not a tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null);
    expect((await actionStudentView({ clerkId: "s1" })).ok).toBe(false);
    expect((await actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: later })).ok).toBe(
      false
    );
    expect(loadStudentView).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses every change while an admin is viewing as the tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({ ...tutor, readOnly: true });
    vi.mocked(tutorWriter).mockResolvedValue(
      "You're viewing as this tutor, so nothing can be changed."
    );
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(leadsClass).mockResolvedValue(true);
    const results = await Promise.all([
      actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: later }),
      actionAssignClass({ cohortId: ID, skillIds: [SKILL], dueOn: later }),
      actionCancelHomework({ id: ID }),
      actionAnswerFlag({ flagId: ID }),
      actionSaveAttendance({ sessionId: ID, missed: [ID2] }),
      actionSaveNote({ studentClerkId: "s1", body: "Likes examples" }),
      actionSaveStudentDates({ studentClerkId: "s1", dates: ["2027-03-06"] }),
    ]);
    for (const r of results)
      expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/viewing/) });
    nothingWritten();
  });

  it("refuses a student who is not this tutor's", async () => {
    expect(await actionStudentView({ clerkId: "someone-else" })).toEqual({
      ok: false,
      error: "This student isn't one of yours.",
    });
    expect(
      await actionAssign({ studentClerkId: "someone-else", skillIds: [SKILL], dueOn: later })
    ).toMatchObject({ ok: false });
    expect((await actionSaveNote({ studentClerkId: "someone-else", body: "x" })).ok).toBe(false);
    expect(
      (await actionSaveStudentDates({ studentClerkId: "someone-else", dates: ["2027-03-06"] })).ok
    ).toBe(false);
    expect(loadStudentView).not.toHaveBeenCalled();
    expect(saveSatDates).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("changes a student's SAT dates in the tutor's own name", async () => {
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(saveSatDates).mockResolvedValue({
      ok: true,
      chosen: ["2027-03-06"],
      next: "2027-03-06",
    });
    const r = await actionSaveStudentDates({ studentClerkId: "s1", dates: ["2027-03-06"] });
    expect(r).toEqual({ ok: true, value: { chosen: ["2027-03-06"], next: "2027-03-06" } });
    expect(saveSatDates).toHaveBeenCalledWith(
      "s1",
      ["2027-03-06"],
      expect.any(Number),
      tutor.userId
    );
  });

  it("keeps Pro open for a student's later date, in the tutor's own name", async () => {
    const ask = { studentClerkId: "s1", date: "2027-06-05" };
    vi.mocked(mayTeach).mockResolvedValue(true);
    expect(await actionKeepPro(ask)).toEqual({ ok: true, value: undefined });
    expect(keepProOpen).toHaveBeenCalledWith({
      clerkId: "s1",
      date: "2027-06-05",
      by: tutor.userId,
    });
  });

  it("is only for the student's own Karman tutor, with a real date", async () => {
    const ask = { studentClerkId: "s1", date: "2027-06-05" };
    vi.mocked(keepProOpen).mockClear();
    vi.mocked(mayTeach).mockResolvedValue(false);
    expect((await actionKeepPro(ask)).ok).toBe(false);
    vi.mocked(mayTeach).mockResolvedValue(true);
    expect((await actionKeepPro({ ...ask, date: "June" })).ok).toBe(false);
    vi.mocked(tutorWriter).mockResolvedValue({ ...tutor, role: "affiliate_tutor" });
    expect((await actionKeepPro(ask)).ok).toBe(false);
    vi.mocked(tutorWriter).mockResolvedValue("Signed out.");
    expect((await actionKeepPro(ask)).ok).toBe(false);
    expect(keepProOpen).not.toHaveBeenCalled();
  });

  it("refuses a class this tutor does not lead", async () => {
    expect((await actionClassView({ cohortId: ID })).ok).toBe(false);
    expect((await actionAssignClass({ cohortId: ID, skillIds: [SKILL], dueOn: later })).ok).toBe(
      false
    );
    expect(loadClassView).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses an affiliate tutor whose plan has lapsed", async () => {
    vi.mocked(tutorCaller).mockResolvedValue({
      ...tutor,
      role: "affiliate_tutor",
      kind: "affiliate",
    });
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(resolveAffiliateManagement).mockResolvedValue({
      allowed: true,
      capabilities: new Set(["view_roster", "remove"]),
      access: "lapsed",
      link: null,
      student: null,
    });
    expect(
      await actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: later })
    ).toMatchObject({
      ok: false,
      error: expect.stringMatching(/isn't active/),
    });
    nothingWritten();
  });

  it("tells an outside tutor it is the plan, never that their own student isn't theirs", async () => {
    const outside = { ...tutor, role: "affiliate_tutor", kind: "affiliate" } as const;
    vi.mocked(tutorCaller).mockResolvedValue(outside);
    vi.mocked(tutorWriter).mockResolvedValue(outside);
    const rights = (allowed: boolean) =>
      vi.mocked(resolveAffiliateManagement).mockResolvedValue({
        allowed,
        capabilities: new Set(["remove"]),
        access: "lapsed",
        link: null,
        student: null,
      });
    const all = async () => {
      rows.hw = { assigned_by_user_id: outside.userId, student: { clerk_id: "s1" } };
      const said = [
        await actionCancelHomework({ id: ID }),
        await actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: later }),
        await actionSaveNote({ studentClerkId: "s1", body: "x" }),
        await actionSaveStudentDates({ studentClerkId: "s1", dates: ["2027-03-06"] }),
      ];
      rows.hw = null;
      return said.map((r) => (r.ok ? "done" : r.error));
    };
    rights(true);
    expect(new Set(await all())).toEqual(new Set(["Your Tutor affiliate plan isn't active."]));
    rights(false);
    expect(new Set(await all())).toEqual(new Set(["This student isn't one of yours."]));
    nothingWritten();
  });

  it("refuses bad input before anything else", async () => {
    vi.mocked(mayTeach).mockResolvedValue(true);
    expect((await actionAssign({ studentClerkId: "s1", skillIds: [], dueOn: later })).ok).toBe(
      false
    );
    expect(
      (await actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: "soon" })).ok
    ).toBe(false);
    expect(
      (await actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: "2020-01-01" })).ok
    ).toBe(false);
    expect(
      (await actionAssign({ studentClerkId: "s1", skillIds: ["not-a-skill"], dueOn: later })).ok
    ).toBe(false);
    expect((await actionSaveAttendance({ sessionId: "x", missed: [] })).ok).toBe(false);
    expect((await actionSaveNote({ studentClerkId: "s1", body: "a".repeat(4001) })).ok).toBe(false);
    expect((await actionSaveStudentDates({ studentClerkId: "s1", dates: ["March"] })).ok).toBe(
      false
    );
    expect(saveSatDates).not.toHaveBeenCalled();
    nothingWritten();
  });
});
