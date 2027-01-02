// What an admin does is written in the log, after it went through, naming whom it was about; a log that fails
// never makes the act look failed; and a line that only keeps a record is not work done on Today. Invented people.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FakeAnswer, FakeOp } from "@/test/fake-supabase";

const db = vi.hoisted(() => ({
  ops: [] as FakeOp[],
  fake: null as null | { client: { from: (t: string) => unknown }; ops: FakeOp[] },
  answer: (() => ({})) as (op: FakeOp) => FakeAnswer,
}));
const { ADMIN } = vi.hoisted(() => ({ ADMIN: "11111111-1111-4111-8111-111111111111" }));
const claim = vi.hoisted(() => ({
  user_id: "22222222-2222-4222-8222-222222222222",
  refund_amount_cents: 250000,
  bonus_amount_cents: 50000,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: () => undefined }));
vi.mock("@/lib/classes/tell", () => ({ tellPlaced: vi.fn() }));
vi.mock("@/lib/classes/tell-tutor", () => ({ tellTutorGiven: vi.fn() }));
vi.mock("@/lib/mail/welcome-team", () => ({ welcomeTeam: vi.fn() }));
vi.mock("@/lib/mail/tell-answers", () => ({ tellScholarship: vi.fn() }));
vi.mock("@/lib/portal/next-term", () => ({ dropTermChange: vi.fn() }));
vi.mock("@/lib/scholarship/payout", () => ({ isStripeTestKey: () => true }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: {
      retrieve: async () => ({
        id: "sub_1",
        status: "active",
        items: { data: [{ id: "si_1", price: { id: "old", lookup_key: "old" } }] },
      }),
      update: vi.fn(),
    },
    prices: { list: async () => ({ data: [{ id: "new" }] }) },
  },
}));
vi.mock("@/lib/auth/proven-email", () => ({ provenEmail: async () => true, notProven: () => "" }));
vi.mock("@/lib/admin/portal/pay-owed", () => ({ owesPay: async () => false }));
vi.mock("@/lib/tutor-pay/setting", () => ({ setPayNeedsApproval: vi.fn() }));
vi.mock("@/lib/scholarship/service", () => ({
  ScholarshipError: class extends Error {},
  approveClaim: async () => claim,
  rejectClaim: async () => claim,
  reopenClaim: async () => claim,
  payClaim: async () => claim,
  markBonusPaid: async () => claim,
  rerunCheck: async () => claim,
}));
vi.mock("@/lib/score-reports/actions", () => ({ actionReviewReport: async () => ({ ok: true }) }));
vi.mock("@/lib/pro-guarantee/actions", () => ({
  actionDecideProClaim: async () => ({ ok: true }),
}));
vi.mock("@/lib/auth/admin-guard", () => ({
  AdminRequiredError: class extends Error {},
  requireAdmin: async () => ({ clerkId: "c_admin", userId: ADMIN }),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { fakeSupabase } = await import("@/test/fake-supabase");
  return {
    createAdminClient: () => {
      db.fake ??= fakeSupabase((op) => db.answer(op));
      const f = db.fake;
      db.ops = f.ops;
      const from = (t: string) => {
        const c = f.client.from(t) as Record<string, unknown>;
        for (const k of ["or", "gte", "range"]) c[k] = () => c;
        return c;
      };
      return { from, rpc: async () => ({ data: null, error: null }) };
    },
  };
});

import { logContact } from "@/lib/admin/crm/history";
import { logAbout } from "@/lib/admin/portal/act-log";
import { adminNames, didSince } from "@/lib/admin/portal/activity";
import * as claims from "../../claims/actions";
import * as classes from "../../cohorts/class-actions";
import * as crm from "../../crm/actions";
import * as pay from "../../money/pay-actions";
import * as people from "../../people/actions";
import * as plans from "../../people/plan-actions";
import * as starts from "../../people/start-actions";
import * as scholarship from "../../scholarship/actions";

const MAYA = claim.user_id;
const TIA = "33333333-3333-4333-8333-333333333333";
const X = "44444444-4444-4444-8444-444444444444";

/** What each table answers; the people are Maya (a student) and Tia (a tutor, unless `tia` says otherwise). */
let tia: Record<string, unknown>;
let tables: Record<string, (op: FakeOp) => FakeAnswer>;
let logFails: boolean;
const person = (op: FakeOp): FakeAnswer => {
  if (op.action === "update") return { data: [{ id: X }] };
  const by = op.filters.find((f) => f[1] === "id" || f[1] === "clerk_id")?.[2];
  const email = op.filters.find((f) => f[0] === "ilike")?.[2];
  const maya = {
    id: MAYA,
    clerk_id: "c_maya",
    role: "student",
    first_name: "Maya",
    last_name: "Reed",
    diagnostic_retakes_remaining: 0,
  };
  const one = by === MAYA || by === "c_maya" || email === "maya@example.com" ? maya : null;
  const u = one ?? (by === TIA || email === "tia@example.com" ? tia : null);
  const list = op.filters.some((f) => f[0] === "limit");
  return { data: list ? (u ? [u] : []) : u };
};
beforeEach(() => {
  db.fake = null;
  db.ops = [];
  logFails = false;
  tia = {
    id: TIA,
    role: "tutor",
    first_name: "Tia",
    last_name: "West",
    hourly_rate: 40,
    cal_connected_at: "2026-11-01",
    cal_event_type_id: 1,
  };
  const work = [
    { id: "a", tutor_id: TIA, payout_amount: 60 },
    { id: "b", tutor_id: TIA, payout_amount: "60.50" },
  ];
  tables = {
    users: person,
    sessions: (op) => ({
      data: op.filters.some((f) => f[1] === "tutor_id") ? work : work.slice(0, 1),
    }),
    cohorts: (op) => ({
      data:
        op.action === "update"
          ? [{ name: "Tuesday" }]
          : op.filters.some((f) => f[0] === "in")
            ? [{ name: "Monday" }]
            : { id: X, name: "Tuesday", max_size: 6, archived_at: null },
    }),
    cohort_members: (op) => ({
      data:
        op.action === "update" && op.filters.some((f) => f[1] === "cohort_id")
          ? [{ user_id: MAYA }]
          : [],
    }),
    sat_dates: () => ({ data: { test_date: "2099-03-14" } }),
    tutor_assignments: () => ({ data: null }),
    subscriptions: (op) => ({
      data: op.filters.some((f) => f[1] === "id")
        ? {
            stripe_subscription_id: "sub_1",
            user_id: "c_maya",
            billing_term: "month",
            plan_id: "pro",
          }
        : [],
    }),
    plan_grants: (op) =>
      op.action === "update"
        ? { data: [{ id: X, user_id: "c_maya", plan_id: "pro" }] }
        : {
            data: [
              {
                id: "g",
                user_id: "c_maya",
                plan_id: "private-10",
                source: "purchase",
                starts_at: "2026-01-01T00:00:00Z",
              },
            ],
          },
    parent_student_links: (op) => ({ data: op.action === "delete" ? [{}] : [] }),
    guarantee_starts: () => ({ data: { student_clerk_id: "c_maya" } }),
    score_reports: () => ({ data: { student_clerk_id: "c_maya" } }),
    pro_guarantee_claims: () => ({ data: { student_clerk_id: "c_maya" } }),
    crm_notes: () => ({ data: [{ id: X }] }),
    crm_tags: () => ({ data: [{ tag: "vip" }] }),
    marketing_leads: () => ({ data: [{ id: "lead-1" }] }),
  };
  db.answer = (op) => {
    if (op.table === "admin_activity" && logFails) throw new Error("the log is down");
    return tables[op.table]?.(op) ?? {};
  };
});
const lines = () =>
  db.ops
    .filter((o) => o.table === "admin_activity" && o.action === "insert")
    .map((o) => o.payload as { action: string; subject: string; words: string; admin_id: string });

const M = `person:${MAYA}`;
const T = `person:${TIA}`;
const key = "maya@example.com";
const C = `contact:u-${MAYA}`;
type Act = [string, () => Promise<{ ok: boolean }>, string, string];
const ACTS: Act[] = [
  [
    "pay approval",
    () => pay.setPayApproval({ on: false }),
    "setting:pay-approval",
    "Tutor pay no longer waits for approval",
  ],
  [
    "rate changed",
    () => pay.setTutorRate({ tutorId: TIA, rate: 42.5 }),
    T,
    "Changed the rate of Tia West from $40 to $42.50 an hour",
  ],
  [
    "pay approved",
    () => pay.approveSessionPay({ sessionId: X }),
    T,
    "Approved $60 for 1 session of Tia West",
  ],
  [
    "pay approved",
    () => pay.approveAllPay({ tutorId: TIA }),
    T,
    "Approved $120.50 for 2 sessions of Tia West",
  ],
  ["pay held", () => pay.holdSessionPay({ sessionId: X }), T, "Held $60 for 1 session of Tia West"],
  [
    "pay released",
    () => pay.releaseSessionPay({ sessionId: X }),
    T,
    "Released $60 for 1 session of Tia West",
  ],
  [
    "role changed",
    () => people.setRole({ userId: TIA, role: "admin" }),
    T,
    "Changed the role of Tia West from tutor to admin",
  ],
  [
    "family unlinked",
    () => people.unlinkFamily({ parentId: TIA, studentId: MAYA }),
    `person:${TIA}:${MAYA}`,
    "Unlinked Tia West from Maya Reed",
  ],
  [
    "placed in class",
    () => people.placeInClass({ userId: MAYA, cohortId: X }),
    M,
    "Placed Maya Reed in Tuesday",
  ],
  [
    "taken out of class",
    () => people.takeOutOfClass({ userId: MAYA, cohortId: X }),
    M,
    "Took Maya Reed out of Tuesday",
  ],
  [
    "retake given",
    () => people.giveRetake({ userId: MAYA }),
    M,
    "Gave Maya Reed one more diagnostic retake",
  ],
  [
    "tutor given",
    () => people.assignTutor({ userId: MAYA, tutorId: TIA }),
    `person:${MAYA}:${TIA}`,
    "Gave Maya Reed the tutor Tia West",
  ],
  [
    "plan given",
    () =>
      plans.actionCompPlan({
        userId: MAYA,
        planId: "pro",
        endsOn: "2099-02-01",
        reason: "A tester",
      }),
    M,
    "Gave Maya Reed Pro through February 1, 2099. Why: A tester",
  ],
  ["plan ended", () => plans.actionEndComp({ grantId: X }), M, "Ended the Pro given to Maya Reed"],
  [
    "billing changed",
    () => plans.actionChangePlan({ subscriptionId: X, planId: "pro", term: "quarter" }),
    M,
    "Changed the Pro of Maya Reed from billed every month to billed every 3 months",
  ],
  [
    "start voided",
    () => starts.actionVoidStart({ startId: X, reason: "The report was edited" }),
    M,
    "Voided the starting score of Maya Reed. Why: The report was edited",
  ],
  [
    "start set",
    () =>
      starts.actionSetStart({
        who: { clerkId: "c_maya" },
        reason: "Read from the report",
        from: { source: "admin" },
        shownScore: 1140,
      }),
    M,
    "Set the starting score of Maya Reed to 1140. Why: Read from the report",
  ],
  [
    "class made",
    () => classes.createClass({ name: "Tuesday", tutorId: TIA, satDate: "2099-03-14", seats: 6 }),
    `class:${X}`,
    "Made Tuesday",
  ],
  [
    "class set up",
    () => classes.setSetupDone({ cohortId: X, done: true }),
    `class:${X}`,
    "Marked Tuesday as set up",
  ],
  [
    "class not set up",
    () => classes.setSetupDone({ cohortId: X, done: false }),
    `class:${X}`,
    "Marked Tuesday as not set up",
  ],
  [
    "class brought back",
    () => classes.bringBack({ cohortId: X }),
    `class:${X}`,
    "Brought back Tuesday",
  ],
  [
    "scholarship approved",
    () => scholarship.actionApproveScholarship({ claimId: X, report: "a".repeat(64), note: "" }),
    M,
    "Approved the scholarship claim of Maya Reed",
  ],
  [
    "scholarship rejected",
    () => scholarship.actionRejectScholarship({ claimId: X, reason: "Not official" }),
    M,
    "Rejected the scholarship claim of Maya Reed. Why: Not official",
  ],
  [
    "claim reopened",
    () => scholarship.actionReopenScholarship({ claimId: X }),
    M,
    "Opened the scholarship claim of Maya Reed again",
  ],
  [
    "scholarship refunded",
    () => scholarship.actionPayScholarship({ claimId: X }),
    M,
    "Refunded $2,500.00 to Maya Reed for the scholarship",
  ],
  [
    "scholarship bonus sent",
    () =>
      scholarship.actionMarkScholarshipBonusPaid({
        claimId: X,
        paidOn: "2026-01-02",
        reference: "ref 1",
      }),
    M,
    "Recorded the scholarship bonus of $500.00 sent to Maya Reed",
  ],
  [
    "score report checked",
    () => claims.reviewReport({ id: X, verdict: "fake", shownTotal: 1140 }),
    M,
    "Marked the score report of Maya Reed fake",
  ],
  [
    "pro claim decided",
    () => claims.decideProClaim({ id: X, decision: "refused", reason: "Too late" }),
    M,
    "Refused the Pro claim of Maya Reed. Why: Too late",
  ],
  [
    "contact stage",
    () => crm.crmSetStage({ key, stage: "talking" }),
    C,
    "Moved to Talking: Maya Reed",
  ],
  [
    "contact owner",
    () => crm.crmSetOwner({ key, ownerUserId: TIA }),
    C,
    "Given to Tia West: Maya Reed",
  ],
  ["contact tag", () => crm.crmAddTag({ key, tag: "vip" }), C, "Tag vip added: Maya Reed"],
  ["contact tag", () => crm.crmRemoveTag({ key, tag: "vip" }), C, "Tag vip taken off: Maya Reed"],
  ["contact note deleted", () => crm.crmDeleteNote({ key, id: X }), C, "Note deleted: Maya Reed"],
];

describe("every act is written down once, and a log that fails leaves it done", () => {
  it.each(ACTS)("%s", async (action, act, subject, words) => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await act()).toMatchObject({ ok: true });
    expect(lines()).toEqual([{ admin_id: ADMIN, action, subject, words }]);
    db.fake = null;
    logFails = true;
    expect(await act()).toMatchObject({ ok: true });
  });

  it("family linked", async () => {
    tia.role = "parent";
    const link = (told?: string) =>
      people.linkFamily({ userId: MAYA, email: "tia@example.com", told });
    // the first press only asks, with both names
    expect(await link()).toMatchObject({
      ok: false,
      ask: { id: TIA, parent: "Tia West", student: "Maya Reed" },
    });
    expect(lines()).toEqual([]);
    expect(await link(TIA)).toMatchObject({ message: "Tia West is linked to Maya Reed." });
    expect(lines()[0]).toMatchObject({
      action: "family linked",
      subject: `person:${TIA}:${MAYA}`,
      words: "Linked Tia West as a parent of Maya Reed",
    });
  });

  it("writes nothing for a press that changed nothing", async () => {
    for (const t of ["sessions", "cohort_members", "parent_student_links", "crm_notes", "crm_tags"])
      tables[t] = () => ({ data: [] });
    await pay.approveAllPay({ tutorId: TIA });
    await people.takeOutOfClass({ userId: MAYA, cohortId: X });
    await people.unlinkFamily({ parentId: TIA, studentId: MAYA });
    await crm.crmDeleteNote({ key, id: X });
    await crm.crmAddTag({ key, tag: "vip" });
    expect(lines()).toEqual([]);
  });

  it("is never stopped by a name that cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    db.answer = () => {
      throw new Error("down");
    };
    await expect(logAbout({ userId: ADMIN }, "retake given", MAYA, String)).resolves.toBe(
      undefined
    );
    await expect(logContact({ userId: ADMIN }, key, "contact tag", "x")).resolves.toBe(undefined);
  });

  it("names no one without an account", async () => {
    await crm.crmDeleteNote({ key: "dana@example.com", id: X });
    expect(lines()[0]).toMatchObject({
      subject: "contact:l-lead-1",
      words: "Note deleted: a lead",
    });
  });
});

it("Today lists what was settled and what changed for a person, and not what was only kept", async () => {
  tables.admin_activity = (op) =>
    op.action === "select"
      ? {
          data: ["role changed", "pay approved", "contact tag", "settled", "retake given"].map(
            (action) => ({
              at: "2026-12-31T18:00:00Z",
              admin_id: TIA,
              action,
              subject: "x",
              words: action,
            })
          ),
        }
      : {};
  const did = await didSince("2026-12-31T00:00:00Z");
  expect(did.map((d) => [d.action, d.waited])).toEqual([
    ["role changed", false],
    ["pay approved", true],
    ["settled", true],
    ["retake given", false],
  ]);
  // and which admin it was
  tables.users = () => ({ data: [tia] });
  expect((await adminNames(did.map((d) => d.admin_id))).get(TIA)).toBe("Tia West");
});

describe("what an act says or refuses", () => {
  it("names the plan that ended", async () => {
    expect(await plans.actionEndComp({ grantId: X })).toEqual({ ok: true, message: "Pro ended." });
  });

  it("says whose role changed, and to what", async () => {
    expect(await people.setRole({ userId: TIA, role: "admin" })).toEqual({
      ok: true,
      message: "Role changed. Tia West is an admin now.",
    });
  });

  it("keeps the role of someone with a family until it is unlinked", async () => {
    tia.role = "parent";
    tables.parent_student_links = () => ({ data: [{ parent_user_id: TIA }] });
    expect(await people.setRole({ userId: TIA, role: "student" })).toEqual({
      ok: false,
      error: "Unlink their family first.",
    });
    expect(db.ops.filter((o) => o.action === "update")).toEqual([]);
  });

  it("does not mark a class with no day as set up", async () => {
    tables.sessions = () => ({ data: [] });
    expect(await classes.setSetupDone({ cohortId: X, done: true })).toEqual({
      ok: false,
      error: "Add its class days first.",
    });
    expect(db.ops.filter((o) => o.table === "cohorts")).toEqual([]);
  });

  it("says why a long tag is refused", async () => {
    expect(await crm.crmAddTag({ key, tag: "x".repeat(120) })).toEqual({
      ok: false,
      error: "Keep a tag to 30 letters, numbers, spaces and dashes.",
    });
  });

  it("places nobody before it was asked, and then says both classes", async () => {
    // seated in Monday; not in Tuesday
    tables.cohort_members = (op) => ({
      data:
        op.action === "update" || op.filters.some((f) => f[0] === "neq")
          ? [{ user_id: MAYA, cohort_id: "monday" }]
          : [],
    });
    const add = { cohortId: X, email: "maya@example.com" };
    expect(await classes.addByEmail(add)).toEqual({
      ok: false,
      error: "Nobody was placed yet.",
      ask: { name: "Maya Reed", from: "Monday" },
    });
    expect(db.ops.filter((o) => o.action !== "select")).toEqual([]);
    expect(await classes.addByEmail({ ...add, told: "Monday" })).toEqual({
      ok: true,
      message: "Moved from Monday to Tuesday. They are being emailed.",
    });
    expect(lines()[0].words).toBe("Moved Maya Reed from Monday to Tuesday");
  });
});
