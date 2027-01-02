import { beforeEach, describe, expect, it, vi } from "vitest";

/** Today's rows for what someone is owed: each shows while it waits and is gone once it is settled. */
type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  fail: "",
  paused: [] as Row[],
}));

vi.mock("server-only", () => ({}));
function table(name: string) {
  const where: ((r: Row) => boolean)[] = [];
  const q: Record<string, unknown> = {};
  for (const k of ["select", "order", "limit", "range"]) q[k] = () => q;
  const keep = (f: (r: Row) => boolean) => (where.push(f), q);
  q.eq = (c: string, v: unknown) => keep((r) => r[c] === v);
  q.neq = (c: string, v: unknown) => keep((r) => r[c] !== v);
  q.in = (c: string, vs: unknown[]) => keep((r) => vs.includes(r[c]));
  q.is = (c: string) => keep((r) => (r[c] ?? null) === null);
  q.not = (c: string) => keep((r) => (r[c] ?? null) !== null);
  q.lte = (c: string, v: string) => keep((r) => String(r[c]) <= v);
  q.gte = (c: string, v: string) => keep((r) => String(r[c]) >= v);
  q.maybeSingle = async () => ({
    data: (m.tables[name] ?? []).find((r) => where.every((w) => w(r))) ?? null,
    error: null,
  });
  q.then = (done: (v: unknown) => unknown) =>
    done(
      name === m.fail
        ? { data: null, error: { message: "unread" } }
        : { data: (m.tables[name] ?? []).filter((r) => where.every((w) => w(r))), error: null }
    );
  return q;
}
vi.mock("@/lib/chat/pause", () => ({ pausedForAdmin: async () => m.paused }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { followUps } from "./needs-dates";
import { newClasses, noTutor, paused, tutorPay } from "./needs-owed";

const now = Date.parse("2026-12-30T18:00:00Z");
const user = (id: string, first_name: string, role = "student"): Row => ({
  id,
  clerk_id: `clerk_${id}`,
  first_name,
  last_name: "Test",
  email: `${id}@example.invalid`,
  role,
});
beforeEach(() => {
  m.fail = "";
  m.tables = { users: [user("a", "Ann"), user("b", "Ben"), user("t", "Tia", "tutor")] };
});

describe("a family who paid for Private and has no tutor", () => {
  const grant = (id: string, revoked_at: string | null = null) => ({
    user_id: `clerk_${id}`,
    plan_id: "private-10",
    created_at: "2026-12-28T18:00:00Z",
    revoked_at,
  });
  it("shows until a tutor is chosen", async () => {
    m.tables.plan_grants = [grant("a"), grant("b")];
    m.tables.tutor_assignments = [{ tutor_user_id: "t", student_user_id: "b", ended_at: null }];
    expect((await noTutor(now)).map((n) => [n.title, n.detail, n.late])).toEqual([
      ["Ann Test", "Paid for Private 10, no tutor yet", true],
    ]);
  });
  it("shows again when their tutor stops, and not once the plan was taken back", async () => {
    m.tables.plan_grants = [grant("a"), grant("b", "2026-12-29T00:00:00Z")];
    m.tables.tutor_assignments = [
      { tutor_user_id: "t", student_user_id: "a", ended_at: "2026-12-29T00:00:00Z" },
    ];
    expect((await noTutor(now)).map((n) => n.title)).toEqual(["Ann Test"]);
  });
  it("is an error, never an empty list, when it cannot be read", async () => {
    m.tables.plan_grants = [grant("a")];
    m.fail = "tutor_assignments";
    await expect(noTutor(now)).rejects.toThrow("unread");
  });
});

describe("tutor pay that waits for his yes", () => {
  const session = (more: Row = {}): Row => ({
    tutor_id: "t",
    scheduled_start: "2026-12-20T18:00:00Z",
    payout_status: "pending",
    payout_amount: "42.50",
    status: "completed",
    ...more,
  });
  it("is one row a tutor, with what is ready and nothing else", async () => {
    m.tables.sessions = [
      session({ scheduled_start: "2026-08-01T18:00:00Z" }), // older than the page's window
      session(),
      session({ pay_approved_at: "2026-12-21T00:00:00Z" }),
      session({ pay_held_at: "2026-12-21T00:00:00Z" }),
      session({ payout_status: "paid" }),
      session({ status: "cancelled" }),
    ];
    expect((await tutorPay(now)).map((n) => [n.title, n.detail, n.at])).toEqual([
      ["Tia Test", "2 sessions to approve, $85", "2026-08-01T18:00:00Z"],
    ]);
  });
  it("tells two tutors of one name apart", async () => {
    m.tables.users = [user("t", "Tia", "tutor"), user("v", "Tia", "tutor")];
    m.tables.sessions = [session(), session({ tutor_id: "v" })];
    expect((await tutorPay(now)).map((n) => n.title)).toEqual([
      "Tia Test, t@example.invalid",
      "Tia Test, v@example.invalid",
    ]);
  });
  it("shows nothing while pay does not wait for approval", async () => {
    m.tables.sessions = [session()];
    m.tables.tutor_pay_settings = [{ id: true, needs_approval: false }];
    expect(await tutorPay(now)).toEqual([]);
  });
});

it("a paused student shows only while no tutor can review it", async () => {
  const one = { pausedAt: "2026-12-28T00:00:00Z", strikes: 3 };
  m.paused = [
    { ...one, userUuid: "a", name: "Ann Test", tutor: false },
    { ...one, userUuid: "b", name: "Ben Test", tutor: true },
  ];
  expect((await paused()).map((n) => n.title)).toEqual(["Ann Test"]);
});

describe("follow-ups he wrote down", () => {
  const task = (id: string, title: string, due_on: string, contact_key = "a@example.invalid") => ({
    id,
    title,
    due_on,
    contact_key,
    done_at: null as string | null,
  });
  it("show on their day and after it, with the way to the person's card", async () => {
    m.tables.crm_tasks = [
      task("1", "Send the times", "2026-12-29"),
      task("2", "Ask again", "2026-12-30", "user:b"),
      task("3", "Next month", "2027-01-30"),
      { ...task("4", "Done already", "2026-12-29"), done_at: "2026-12-29T00:00:00Z" },
    ];
    expect(
      (await followUps(now)).map((n) => [n.title, n.detail, n.late, "page" in n && n.page])
    ).toEqual([
      ["Ann Test", "Send the times", true, "/admin/crm/u-a"],
      ["Ben Test", "Ask again", false, "/admin/crm/u-b"],
    ]);
  });
  it("leaves out the one a school's own request made: the request is its own row", async () => {
    const email = "school@example.invalid";
    m.tables.marketing_leads = [{ id: "l", email, name: "Sam", source: "school_call" }];
    m.tables.crm_tasks = [
      task("1", "Call back about Test High", "2026-12-29", email),
      task("2", "Send the price", "2026-12-29", email),
    ];
    expect((await followUps(now)).map((n) => n.detail)).toEqual(["Send the price"]);
  });
});

describe("a class on sale that nobody teaches", () => {
  it("shows each one until a class for its SAT is made, and again once that class is closed", async () => {
    m.fail = "";
    m.tables = { cohorts: [] };
    expect((await newClasses(now)).map((n) => n.title)).toEqual([
      "Class for the May 1 SAT",
      "Class for the June 5 SAT",
      "Class for the August 28 SAT",
    ]);
    m.tables.cohorts = [{ sat_date: "2027-05-01", tier: "small_group", archived_at: null }];
    expect(await newClasses(now)).toHaveLength(2);
    m.tables.cohorts[0].archived_at = "2026-12-30T00:00:00Z";
    expect(await newClasses(now)).toHaveLength(3);
  });

  it("comes up again as the next one goes on sale, dated from that day", async () => {
    m.tables = { cohorts: [] };
    const all = await newClasses(Date.parse("2027-02-23T18:00:00Z"));
    expect(all.at(-1)).toMatchObject({ id: "class:cohort-september-2027", late: false });
    expect(all.at(-1)!.at.slice(0, 10)).toBe("2027-02-22");
  });

  it("is said to be unread, never empty, when the classes cannot be read", async () => {
    m.fail = "cohorts";
    await expect(newClasses(now)).rejects.toThrow();
    m.fail = "";
  });
});
