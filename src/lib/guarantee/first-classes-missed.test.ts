// Every class counts, starting with the first (founder, 2026-12-31: "Just because you can't show up to the first class
// doesn't mean that class is excused"): a student who paid and had their seat in time, and never came to the first ones.
// The student's page, the parent's, the email and the claim, all from the same records. Made-up people, in memory.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { alertsOf } from "@/app/dashboard/parent/_portal/Guarantee";
import { attentionOf } from "@/app/dashboard/parent/_portal/attention";
import { sampleView } from "@/app/dev/parent/samples";
import { memorySupabase } from "@/test/memory-supabase";
import type { PlanGrant } from "@/lib/plans/plan-data";

const m = vi.hoisted(() => ({ client: null as unknown, bought: [] as Record<string, unknown>[] }));
vi.mock("server-only", () => ({}));
vi.mock("next/font/local", () => ({
  default: () => ({ className: "", variable: "", style: { fontFamily: "" } }),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.client }));
vi.mock("@/lib/plans", async (real) => ({
  ...(await real<typeof import("@/lib/plans")>()),
  getClaimPurchases: async () => m.bought,
  taughtPurchases: async () => m.bought as unknown as PlanGrant[],
  getPlan: async () => ({ planId: "cohort", sources: [] }),
}));
import { drawMail } from "@/lib/mail/mail";
import { guaranteeBehind } from "@/lib/mail/runs/guarantee-behind";
import type { Run } from "@/lib/mail/runs/kit";
import { statusOf } from "./claim-rules";
import {
  adminGuaranteeClaims,
  loadGuarantee,
  readGuarantee,
  sendGuaranteeClaim,
} from "./claim-store";

const DAY = 86_400_000;
const FIRST = Date.parse("2027-01-04T23:00:00Z");
const at = (d: number) => new Date(FIRST + d * DAY).toISOString();
const SAT = "2027-03-06";
const REPORT = "00000000-0000-4000-8000-0000000000a1";
const STUDENT = { id: "u1", clerkId: "clerk_1" };
/** A Wednesday, 5:10 pm Central, in the third week: four classes held. */
const WEEK_3 = new Date("2027-01-20T23:10:00Z");
const AFTER = new Date("2027-03-20T18:00:00Z");
const person = { goal_sat_score: null, created_at: at(-30), last_name: null, time_zone: null };

const tables = () => ({
  users: [
    {
      ...person,
      id: "u1",
      clerk_id: "clerk_1",
      first_name: "Alexandria",
      email: "a@example.com",
      role: "student",
    },
    {
      ...person,
      id: "p1",
      clerk_id: "clerk_p",
      first_name: "Rosalind",
      email: "p@example.com",
      role: "parent",
    },
  ],
  parent_student_links: [{ parent_user_id: "p1", student_user_id: "u1" }],
  mail_log: [] as Record<string, unknown>[],
  plan_grants: [
    {
      user_id: "clerk_1",
      plan_id: "cohort",
      source: "purchase",
      starts_at: at(-14),
      revoked_at: null,
    },
  ],
  cohorts: [{ id: "k1", sat_date: SAT, tutor_user_id: "t1" }],
  cohort_members: [{ cohort_id: "k1", user_id: "u1", joined_at: at(-10), left_at: null }],
  sessions: Array.from({ length: 18 }, (_, i) => ({
    id: `s${i}`,
    cohort_id: "k1",
    scheduled_start: at(Math.floor(i / 2) * 7 + (i % 2) * 2),
    scheduled_end: null,
    status: "completed",
  })),
  class_attendance: [] as Record<string, unknown>[],
  exam_sittings: Array.from({ length: 9 }, (_, w) => ({
    student_id: "clerk_1",
    form: w + 1,
    completed_at: at(w * 7 + 1),
  })),
  guarantee_starts: [
    {
      id: "g1",
      student_clerk_id: "clerk_1",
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
      kind: "after",
      created_at: "2027-03-19T18:00:00Z",
      read_total: 1200,
      read_test_date: SAT,
      corrected_at: null,
      review_verdict: null,
    },
  ],
  guarantee_claims: [] as Record<string, unknown>[],
  live_event_rsvps: [],
  live_events: [],
  seat_reservations: [],
  cohort_deposits: [],
  quiz_runs: [],
  tutor_homework: [],
  bookings: [],
  session_attendance: [],
  review_sets: [],
});
let t = tables();
const open = () => {
  m.client = memorySupabase(t).client;
};
/** The tutor marked them away from the first `n` classes, and there at the rest. */
const missedFirst = (n: number) => {
  t.class_attendance = t.sessions.map((s, i) => ({
    session_id: s.id,
    student_user_id: "u1",
    present: i >= n,
    marked_at: s.scheduled_start,
  }));
  // before the SAT there is no final report yet
  open();
};
const classes = async (now: Date) =>
  (await loadGuarantee(STUDENT, now))!.gauges.find((g) => g.key === "classes");
/** What the parent's page and Home say, from the parent's own reading of the records. */
const parentSees = async (now: Date) => {
  const promise = statusOf((await readGuarantee(STUDENT, now))!);
  const child = {
    ...sampleView("cohort", undefined).child!,
    letters: [],
    thread: [],
    paused: false,
    guaranteed: true,
    start: "in" as const,
    promise,
  };
  return {
    state: promise.state,
    page: alertsOf(promise, { plan: "cohort", name: "Alexandria" }).map((a) => a.say),
    home: attentionOf(child)?.say,
  };
};
const mails = async (now: Date) => {
  const hour = Math.floor(now.getTime() / 3_600_000) * 3_600_000;
  const out = [];
  for (let i = 0; i < 6; i++)
    out.push(
      ...(await guaranteeBehind({
        db: m.client,
        now: new Date(hour + i * 600_000),
        since: "",
      } as unknown as Run))
    );
  return out.map((d) => drawMail(d.mail));
};

beforeEach(() => {
  t = tables();
  m.bought = [
    { id: "g1", ref: "cs_1", plan: "cohort", satDay: SAT, paidSat: SAT, boughtAt: at(-14) },
  ];
});

const TWO = "2 live classes were missed, the most the guarantee allows.";
const THREE = "3 live classes were missed, the latest on January 11. The guarantee allows 2.";

describe("never came to the first two classes", () => {
  beforeEach(() => missedFirst(2));

  it("is told that no other may be missed: student, parent and email", async () => {
    const v = (await loadGuarantee(STUDENT, WEEK_3))!;
    expect(v).toMatchObject({ state: "attention", byHand: false, late: false });
    expect(v.behind.map((b) => b.say)).toEqual([TWO]);
    expect(await classes(WEEK_3)).toMatchObject({ of: 16 });
    const p = await parentSees(WEEK_3);
    expect(p).toMatchObject({ state: "attention", home: TWO });
    expect(p.page).toEqual([`${TWO} Alexandria needs to attend every class that is left.`]);
    const [mail, ...more] = await mails(WEEK_3);
    expect(more).toEqual([]);
    expect(mail.text).toContain(TWO);
    expect(mail.text).toContain("Alexandria can still catch up");
  });

  it("keeps the guarantee with the other sixteen", async () => {
    expect(await classes(AFTER)).toEqual({ key: "classes", count: 16, of: 16, done: true });
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, AFTER)).toEqual({ ok: true });
  });
});

describe("never came to the first three classes", () => {
  beforeEach(() => missedFirst(3));

  it("has lost the guarantee by the third: student, parent and email", async () => {
    const v = (await loadGuarantee(STUDENT, WEEK_3))!;
    expect(v).toMatchObject({ state: "lost", byHand: false });
    expect(v.behind).toMatchObject([{ key: "classes", state: "missed", say: THREE }]);
    expect(await parentSees(WEEK_3)).toEqual({
      state: "lost",
      page: [THREE],
      home: "The score guarantee has ended.",
    });
    const [mail, ...more] = await mails(WEEK_3);
    expect(more).toEqual([]);
    expect(mail.subject).toBe("Alexandria's score guarantee has ended");
    expect(mail.text).toContain(THREE);
  });

  it("is refused a claim, however well the rest went", async () => {
    expect(await classes(AFTER)).toMatchObject({ count: 15, of: 16, done: false });
    expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, AFTER)).toEqual({
      ok: false,
      why: "work",
    });
    expect(t.guarantee_claims).toEqual([]);
  });
});

it("a class held before the seat was given is not excused: Admin is told, also when the plan was written later", async () => {
  t.cohort_members[0].joined_at = at(5);
  missedFirst(0);
  // paid in time by the payment's own record, and the plan written after the second class
  m.bought[0].boughtAt = at(4);
  t.cohort_deposits = [{ checkout_session_id: "cs_1", paid_at: at(-3) }] as never[];
  t.class_attendance = [];
  open();
  expect(await loadGuarantee(STUDENT, AFTER)).toMatchObject({ late: false, byHand: true });
  expect(await classes(AFTER)).toEqual({ key: "classes", count: 16, of: 16, done: true });
  expect(await sendGuaranteeClaim(STUDENT, { reportId: REPORT }, AFTER)).toEqual({ ok: true });
  expect((await adminGuaranteeClaims())[0].eye).toEqual([
    "2 classes were held before their seat was given",
  ]);
});
