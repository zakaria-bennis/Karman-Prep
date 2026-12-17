// Every refusal of the tutor portal's actions: signed out, viewing as someone else, not this
// tutor's student, class or session, a lapsed affiliate plan, and bad input. Nothing is written in
// any of these cases.
import { beforeEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), upsert: vi.fn() }));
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
  chain.maybeSingle = vi.fn(async () => ({ data: null, error: null }));
  chain.insert = (...a: unknown[]) => (writes.insert(...a), Promise.resolve({ error: null }));
  chain.update = (...a: unknown[]) => (writes.update(...a), chain);
  chain.upsert = (...a: unknown[]) => (writes.upsert(...a), Promise.resolve({ error: null }));
  return { createAdminClient: () => ({ from: () => chain }) };
});
vi.mock("@/lib/tutor-portal/access", () => ({
  tutorCaller: vi.fn(),
  mayTeach: vi.fn(),
  leadsClass: vi.fn(),
  ownsBooking: vi.fn(),
}));
vi.mock("@/lib/tutor-portal/student", () => ({ loadStudentView: vi.fn() }));
vi.mock("@/lib/tutor-portal/class", () => ({ loadClassView: vi.fn() }));
vi.mock("@/lib/integrity/load", () => ({ loadSignals: vi.fn(async () => []) }));
const worth = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/integrity/switch", () => ({
  get WORTH_A_LOOK_ON() {
    return worth.on;
  },
}));
vi.mock("@/lib/tutor-affiliate/server", () => ({ affiliateDeps: {} }));
vi.mock("@/lib/tutor-affiliate/service", () => ({ resolveAffiliateManagement: vi.fn() }));

import {
  leadsClass,
  mayTeach,
  ownsBooking,
  tutorCaller,
  type TutorCaller,
} from "@/lib/tutor-portal/access";
import { loadSignals } from "@/lib/integrity/load";
import { loadClassView } from "@/lib/tutor-portal/class";
import { loadStudentView } from "@/lib/tutor-portal/student";
import { resolveAffiliateManagement } from "@/lib/tutor-affiliate/service";
import {
  actionAnswerFlag,
  actionAssign,
  actionAssignClass,
  actionCancelHomework,
  actionClassView,
  actionMarkAttendance,
  actionStudentView,
  actionWorthALook,
} from "./actions";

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
  vi.mocked(mayTeach).mockResolvedValue(false);
  vi.mocked(leadsClass).mockResolvedValue(false);
  vi.mocked(ownsBooking).mockResolvedValue(null);
});

const nothingWritten = () => {
  expect(writes.insert).not.toHaveBeenCalled();
  expect(writes.update).not.toHaveBeenCalled();
  expect(writes.upsert).not.toHaveBeenCalled();
};

describe("worth a look", () => {
  it("is off by default: nothing is read, for anyone, until the switch is turned on", async () => {
    const real =
      await vi.importActual<typeof import("@/lib/integrity/switch")>("@/lib/integrity/switch");
    expect(real.WORTH_A_LOOK_ON).toBe(false);
    worth.on = false;
    try {
      vi.mocked(tutorCaller).mockResolvedValue(tutor);
      vi.mocked(mayTeach).mockResolvedValue(true);
      vi.mocked(leadsClass).mockResolvedValue(true);
      expect(await actionWorthALook({ clerkId: "s1", cohortId: ID })).toEqual({
        ok: true,
        value: [],
      });
      expect(tutorCaller).not.toHaveBeenCalled();
      expect(loadSignals).not.toHaveBeenCalled();
    } finally {
      worth.on = true;
    }
  });

  it("is read for no one but the student's tutor", async () => {
    vi.mocked(tutorCaller).mockResolvedValue(null);
    expect((await actionWorthALook({ clerkId: "s1", cohortId: null })).ok).toBe(false);
    vi.mocked(tutorCaller).mockResolvedValue(tutor);
    expect(await actionWorthALook({ clerkId: "someone-else", cohortId: ID })).toEqual({
      ok: false,
      error: "This student isn't one of yours.",
    });
    expect((await actionWorthALook({ clerkId: "s1", cohortId: "not-an-id" })).ok).toBe(false);
    expect(loadSignals).not.toHaveBeenCalled();
  });

  it("compares classmates only for the tutor who leads the class", async () => {
    vi.mocked(mayTeach).mockResolvedValue(true);
    expect(await actionWorthALook({ clerkId: "s1", cohortId: ID })).toEqual({
      ok: true,
      value: [],
    });
    expect(loadSignals).toHaveBeenLastCalledWith("s1", { classmates: false });
    await actionWorthALook({ clerkId: "s1", cohortId: null });
    expect(leadsClass).toHaveBeenCalledTimes(1);
    expect(loadSignals).toHaveBeenLastCalledWith("s1", { classmates: false });
    vi.mocked(leadsClass).mockResolvedValue(true);
    await actionWorthALook({ clerkId: "s1", cohortId: ID });
    expect(loadSignals).toHaveBeenLastCalledWith("s1", { classmates: true });
    nothingWritten();
  });
});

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
    vi.mocked(mayTeach).mockResolvedValue(true);
    vi.mocked(leadsClass).mockResolvedValue(true);
    const results = await Promise.all([
      actionAssign({ studentClerkId: "s1", skillIds: [SKILL], dueOn: later }),
      actionAssignClass({ cohortId: ID, skillIds: [SKILL], dueOn: later }),
      actionCancelHomework({ id: ID }),
      actionAnswerFlag({ flagId: ID }),
      actionMarkAttendance({ sessionId: ID, studentUserId: ID2, present: true }),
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
    expect(loadStudentView).not.toHaveBeenCalled();
    nothingWritten();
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
    expect(
      (await actionMarkAttendance({ sessionId: "x", studentUserId: ID2, present: true })).ok
    ).toBe(false);
    nothingWritten();
  });
});
