// The guarantee read from the records, on an in-memory database with made-up people: what a Cohort student's
// classes, exams and homework come to, the claim they send, and the admin's answer.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  client: null as unknown,
  purchase: null as { plan: string; satDay: string } | null,
  /** When its claim days end. */
  closes: "9999",
  planId: "free",
  grantFails: 0,
  grants: [] as Record<string, unknown>[],
  mail: [] as { to: string; mail: { title: string } }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/plans", async (real) => ({
  ...(await real<typeof import("@/lib/plans")>()),
  getClaimPurchase: async (_id: string, _source: unknown, now: Date) =>
    now.toISOString() < m.closes ? m.purchase : null,
  getPlan: async () => ({ planId: m.planId, sources: [] }),
  grantPlan: async (g: Record<string, unknown>) => {
    if (m.grantFails-- > 0) throw new Error("down");
    m.grants.push(g);
  },
}));
vi.mock("@/lib/mail/again", () => ({
  sendOnce: async (w: { to: string; mail: { title: string } }) => {
    m.mail.push(w);
    return true;
  },
}));

import {
  adminGuaranteeClaims,
  decideGuaranteeClaim,
  finishGuaranteeClaim,
  guaranteeStays,
  loadGuarantee,
  sendGuaranteeClaim,
} from "./claim-store";

const REPORT = "00000000-0000-4000-8000-0000000000a1";
const STUDENT = { id: "u1", clerkId: "clerk_1" };
const AFTER = new Date("2027-03-20T18:00:00Z");
const DAY = 86_400_000;
const FIRST = Date.parse("2027-01-04T23:00:00Z");
const at = (day: number) => new Date(FIRST + day * DAY).toISOString();

/** Eighteen classes over nine weeks, an exam every week, twenty pieces of homework, one not done. */
const tables = () => ({
  users: [
    {
      id: "u1",
      clerk_id: "clerk_1",
      email: "alexandria@example.com",
      first_name: "Alexandria",
      last_name: "Montgomery-Fitzgerald",
      role: "student",
    },
    { id: "p1", clerk_id: "clerk_p", email: "parent@example.com", first_name: "Rosalind" },
  ],
  parent_student_links: [{ parent_user_id: "p1", student_user_id: "u1" }],
  cohorts: [{ id: "k1", sat_date: "2027-03-06", tutor_user_id: "t1" }],
  cohort_members: [{ cohort_id: "k1", user_id: "u1", left_at: null }],
  sessions: Array.from({ length: 18 }, (_, i) => ({
    id: `s${i}`,
    cohort_id: "k1",
    scheduled_start: at(Math.floor(i / 2) * 7 + (i % 2) * 2),
    scheduled_end: null,
    status: "completed",
  })),
  class_attendance: [0, 5, 9].map((i) => ({
    session_id: `s${i}`,
    student_user_id: "u1",
    present: false,
  })),
  live_event_rsvps: [{ user_id: "u1", event_id: "w1", joined_at: at(36) }],
  live_events: [{ id: "w1", kind: "workshop", starts_at: at(36), cancelled_at: null }],
  exam_sittings: Array.from({ length: 9 }, (_, w) => ({
    student_id: "clerk_1",
    form: w + 1,
    completed_at: at(w * 7 + 1),
  })),
  quiz_runs: [],
  tutor_homework: Array.from({ length: 20 }, (_, i) => ({
    id: `h${i}`,
    student_user_id: "u1",
    assigned_by_user_id: "t1",
    kind: "skill",
    title: "Linear functions",
    due_on: at(i * 3).slice(0, 10),
    status: i === 4 ? "assigned" : "completed",
    completed_at: i === 4 ? null : at(i * 3),
    created_at: at(i * 3 - 3),
  })),
  seat_reservations: [],
  guarantee_starts: [
    {
      id: "g1",
      student_clerk_id: "clerk_1",
      reservation_id: null,
      score: 1180,
      source: "report",
      set_at: at(-5),
      voided_at: null,
    },
  ],
  score_reports: [
    {
      id: REPORT,
      student_clerk_id: "clerk_1",
      reservation_id: null,
      kind: "after",
      created_at: "2027-03-19T18:00:00Z",
      read_total: 1240,
      read_test_date: "2027-03-06",
      corrected_at: null,
      review_verdict: null,
    },
  ],
  guarantee_claims: [] as Record<string, unknown>[],
  plan_grants: [] as Record<string, unknown>[],
  bookings: [] as Record<string, unknown>[],
  session_attendance: [] as Record<string, unknown>[],
  review_sets: [] as Record<string, unknown>[],
});
let t = tables();
const open = (fails?: (table: string) => boolean) => {
  m.client = memorySupabase(t, { fails }).client;
};

beforeEach(() => {
  t = tables();
  Object.assign(m, {
    purchase: { plan: "cohort", satDay: "2027-03-06" },
    closes: "9999",
    planId: "free",
    grantFails: 0,
    grants: [],
    mail: [],
  });
  open();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("where a student stands", () => {
  it("is counted from the records, after the plan has ended too", async () => {
    const v = await loadGuarantee(STUDENT, AFTER);
    // three missed, one made up at a workshop
    expect(v?.gauges.map((g) => [g.key, g.count, g.of])).toEqual([
      ["classes", 16, 16],
      ["tests", 9, 9],
      ["practice", 95, 90],
    ]);
    expect(v).toMatchObject({ target: 1340, result: "full", why: null, claim: null });
  });

  it("is nobody's without a plan that carries it", async () => {
    m.purchase = null;
    expect(await loadGuarantee(STUDENT, AFTER)).toBeNull();
  });

  it("throws, and shows nothing, when a part could not be read", async () => {
    for (const broken of ["class_attendance", "exam_sittings", "guarantee_claims", "review_sets"]) {
      open((table) => table === broken);
      await expect(loadGuarantee(STUDENT, AFTER)).rejects.toThrow();
    }
  });
});

describe("a claim", () => {
  it("is saved with the counts as they stood, once", async () => {
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, AFTER)).toEqual({ ok: true });
    expect(t.guarantee_claims[0]).toMatchObject({
      student_clerk_id: "clerk_1",
      plan_id: "cohort",
      start_score: 1180,
      target: 1340,
      final_score: 1240,
      result: "full",
    });
    Object.assign(t.guarantee_claims[0], { status: "submitted", created_at: at(75) });
    open();
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, AFTER)).toEqual({
      ok: false,
      why: "claimed",
    });
  });

  it("takes only the student's own final report", async () => {
    const other = "00000000-0000-4000-8000-0000000000b2";
    expect(await sendGuaranteeClaim(STUDENT, { reportId: other }, AFTER)).toEqual({
      ok: false,
      why: "report",
    });
  });
});

describe("the admin's answer", () => {
  const ID = "00000000-0000-4000-8000-0000000000c1";
  const claim = (over = {}) => {
    t.guarantee_claims = [
      {
        id: ID,
        student_clerk_id: "clerk_1",
        plan_id: "cohort",
        start_score: 1180,
        target: 1340,
        final_score: 1240,
        final_report_id: REPORT,
        result: "full",
        standing: { gauges: [], behind: [], testDate: "2027-03-06" },
        status: "submitted",
        remedy: null,
        reason: null,
        created_at: at(75),
        ...over,
      },
    ];
    open();
  };

  it("records what the family chose, and tells the student and each parent", async () => {
    claim();
    expect((await adminGuaranteeClaims())[0]).toMatchObject({
      studentName: "Alexandria Montgomery-Fitzgerald",
      status: "submitted",
    });
    expect(
      await decideGuaranteeClaim({ id: ID, decision: "approved", remedy: "refund" }, "admin", AFTER)
    ).toEqual({ ok: true });
    expect(t.guarantee_claims[0]).toMatchObject({ status: "approved", remedy: "refund" });
    expect(m.mail.map((x) => x.to)).toEqual(["alexandria@example.com", "parent@example.com"]);
    expect(JSON.stringify(m.mail[0])).toContain("Everything you paid goes back");
    expect(m.grants).toEqual([]);
    expect(
      await decideGuaranteeClaim({ id: ID, decision: "refused", reason: "Late" }, "admin", AFTER)
    ).toMatchObject({ ok: false });
  });

  it("gives only what the result gives, and adds the free Pro itself", async () => {
    claim({ result: "higher", target: null });
    expect(
      await decideGuaranteeClaim({ id: ID, decision: "approved", remedy: "refund" }, "admin", AFTER)
    ).toMatchObject({ ok: false });
    expect(
      await decideGuaranteeClaim(
        { id: ID, decision: "approved", remedy: "pro-months" },
        "admin",
        AFTER
      )
    ).toEqual({ ok: true });
    expect(m.grants[0]).toMatchObject({
      userId: "clerk_1",
      planId: "pro",
      sourceRef: `guarantee:${ID}`,
      expiresAt: "2027-06-21T12:00:00.000Z",
    });
  });

  it("refuses with the reason, and the student may then send a better report", async () => {
    claim();
    expect(
      await decideGuaranteeClaim(
        { id: ID, decision: "refused", reason: "The name does not match." },
        "admin",
        AFTER
      )
    ).toEqual({ ok: true });
    expect(JSON.stringify(m.mail)).toContain("The name does not match.");
    open();
    expect(await loadGuarantee(STUDENT, AFTER)).toMatchObject({
      why: "answered",
      claim: { status: "refused" },
    });
    t.score_reports.unshift({
      ...t.score_reports[0],
      id: "00000000-0000-4000-8000-0000000000a2",
      created_at: "2027-03-20T12:00:00Z",
    });
    open();
    expect(await loadGuarantee(STUDENT, AFTER)).toMatchObject({ why: null, result: "full" });
  });
});

describe("once the claim days are over", () => {
  const LATE = new Date("2027-05-20T18:00:00Z");
  const OTHER = "00000000-0000-4000-8000-0000000000a2";
  const bought = { plan: null, bought: true };
  beforeEach(() => {
    m.closes = "2027-05-06T12:00:00.000Z";
  });

  it("keeps the claim of a family whose report came in time, and offers no upload", async () => {
    expect(await loadGuarantee(STUDENT, LATE)).toMatchObject({
      result: "full",
      takes: { start: false, final: false },
    });
    expect(await guaranteeStays("clerk_1", bought)).toBe(true);
    // a later report, by the seat's link, does not take its place
    t.score_reports.push({ ...t.score_reports[0], id: OTHER, created_at: "2027-05-19T18:00:00Z" });
    open();
    expect((await loadGuarantee(STUDENT, LATE))?.report?.id).toBe(REPORT);
    expect(await sendGuaranteeClaim(STUDENT, { reportId: OTHER }, LATE)).toEqual({
      ok: false,
      why: "sent-late",
    });
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, LATE)).toEqual({ ok: true });
  });

  it("is over for a report sent too late, and for none", async () => {
    t.score_reports[0].created_at = "2027-05-19T18:00:00Z";
    open();
    expect(await loadGuarantee(STUDENT, LATE)).toBeNull();
    expect(await guaranteeStays("clerk_1", bought)).toBe(false);
  });

  it("asks nothing for who never bought one, or whose claim is still open", async () => {
    open(() => true);
    expect(await guaranteeStays("clerk_1", null)).toBe(false);
    expect(await guaranteeStays("clerk_1", { plan: null, bought: false })).toBe(false);
    expect(await guaranteeStays("clerk_1", { plan: "cohort", bought: true })).toBe(false);
    // and a failed read hides the folder, never the portal
    expect(await guaranteeStays("clerk_1", bought)).toBe(false);
  });
});

describe("free Pro that did not go through", () => {
  const ID = "00000000-0000-4000-8000-0000000000c1";
  const approve = { id: ID, decision: "approved", remedy: "pro-months" } as const;
  beforeEach(() => {
    t.guarantee_claims = [
      {
        id: ID,
        student_clerk_id: "clerk_1",
        plan_id: "cohort",
        start_score: 1480,
        target: null,
        final_score: 1470,
        final_report_id: REPORT,
        result: "higher",
        standing: {},
        status: "submitted",
        remedy: null,
        reason: null,
        created_at: at(75),
      },
    ];
    open();
  });
  const added = () => {
    t.plan_grants = m.grants.map((g) => ({ source: g.source, source_ref: g.sourceRef }));
    open();
  };

  it("is tried twice by itself", async () => {
    m.grantFails = 1;
    expect(await decideGuaranteeClaim(approve, "admin", AFTER)).toEqual({ ok: true });
    expect(m.grants).toHaveLength(1);
  });

  it("is said, tells nobody yet, and is finished once with one more press", async () => {
    m.grantFails = 3;
    expect(await decideGuaranteeClaim(approve, "admin", AFTER)).toEqual({
      ok: true,
      unadded: true,
    });
    expect(m.mail).toEqual([]);
    open();
    expect((await adminGuaranteeClaims())[0]).toMatchObject({
      status: "approved",
      owesMonths: true,
    });
    m.grantFails = 2;
    expect((await finishGuaranteeClaim(ID, AFTER)).ok).toBe(false);
    expect(await finishGuaranteeClaim(ID, AFTER)).toEqual({ ok: true });
    expect(m.grants).toMatchObject([{ planId: "pro", sourceRef: `guarantee:${ID}` }]);
    expect(m.mail).toHaveLength(2);
    added();
    expect((await adminGuaranteeClaims())[0].owesMonths).toBe(false);
    expect(await finishGuaranteeClaim(ID, AFTER)).toEqual({ ok: true });
    expect(m.grants).toHaveLength(1);
  });

  it("is added only to a claim approved for it", async () => {
    expect((await finishGuaranteeClaim(ID, AFTER)).ok).toBe(false);
    expect(m.grants).toEqual([]);
  });
});

describe("Private sessions", () => {
  const NOW = new Date(FIRST + 60 * DAY);
  beforeEach(() => {
    m.purchase = { plan: "private-10", satDay: "2027-06-05" };
    t.score_reports = [];
    t.bookings = Array.from({ length: 11 }, (_, i) => ({
      id: `b${i}`,
      student_id: "u1",
      plan_tier: "private",
      scheduled_start: at(i * 7),
      scheduled_end: new Date(FIRST + i * 7 * DAY + 3_600_000).toISOString(),
      status: "scheduled",
    }));
  });

  it("the tutor missed are not attended, not missed, and use up no hour", async () => {
    t.session_attendance = [
      { booking_id: "b0", outcome: "tutor_absent" },
      { booking_id: "b1", outcome: "held" },
    ];
    open();
    const v = await loadGuarantee(STUDENT, NOW);
    expect(v?.gauges[0]).toMatchObject({ count: 8, of: 10 });
    expect(v?.behind.map((b) => b.key)).not.toContain("classes");
    // the last of the ten is the eleventh booked, on March 15
    expect(v?.satBy).toBe("2027-04-14");
  });

  it("are not counted while who came could not be read", async () => {
    open((table) => table === "session_attendance");
    await expect(loadGuarantee(STUDENT, NOW)).rejects.toThrow();
  });
});
