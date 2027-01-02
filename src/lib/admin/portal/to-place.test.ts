import { beforeEach, describe, expect, it, vi } from "vitest";

/** Classes, "To place": every Cohort student waiting for the founder to place them. */
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  failing: null as string | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/portal/exam-scores", () => ({ loadScoredExams: vi.fn() }));

function table(name: string) {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const rowsOf = () => (m.tables[name] ?? []).filter((r) => where.every((w) => w(r)));
  const q = {
    select: () => q,
    order: () => q,
    eq: (c: string, v: unknown) => (where.push((r) => r[c] === v), q),
    in: (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q),
    is: (c: string, v: unknown) => (where.push((r) => (r[c] ?? null) === v), q),
    range: () => q,
    then: (done: (v: unknown) => unknown) =>
      done(
        m.failing === name
          ? { data: null, error: { message: "Synthetic read failure" } }
          : { data: rowsOf(), error: null }
      ),
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { seatsToPlace } from "./to-place";

const NOW = new Date("2026-12-02T12:00:00Z");
const user = (n: number, sat: string | null = "2027-03-13", email: string | null = null) => ({
  id: `uuid-${n}`,
  clerk_id: `user_${n}`,
  first_name: `Student${n}`,
  last_name: "Test",
  email,
  sat_test_date: sat,
});
const grant = (n: number, over: Record<string, unknown> = {}) => ({
  id: `g${n}`,
  user_id: `user_${n}`,
  plan_id: "cohort",
  source: "purchase",
  created_at: "2026-12-01T00:00:00Z",
  starts_at: "2026-12-01T00:00:00Z",
  expires_at: null,
  revoked_at: null,
  ...over,
});
const seat = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  status: "paid",
  student_first_name: "Seat",
  parent_name: "A parent",
  parent_email: "parent@example.test",
  start_score: 1150,
  paid_at: "2026-12-01T00:00:00Z",
  clerk_user_id: null,
  payment_option: "full",
  ...over,
});
const running = { status: "active", sat_date: "2027-03-13", ended_at: null, archived_at: null };

beforeEach(() => {
  m.failing = null;
  m.tables = { seat_reservations: [], plan_grants: [], users: [], cohort_members: [] };
});

describe("To place", () => {
  it("tells two of one name apart by email: a seat with no account by the parent's", async () => {
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1" }),
      seat("s2", { clerk_user_id: "user_2" }),
      seat("s3", { student_first_name: "Leo" }),
      seat("s4", { student_first_name: "Leo", parent_email: "other@example.test" }),
      seat("s5", { student_first_name: "Ada" }),
    ];
    const leo = { first_name: "Leo", last_name: "Park" };
    m.tables.users = [
      { ...user(1, undefined, "leo1@example.test"), ...leo },
      { ...user(2, undefined, "leo2@example.test"), ...leo },
    ];
    expect((await seatsToPlace(NOW))?.map((s) => s.who)).toEqual([
      "Leo Park, leo1@example.test",
      "Leo Park, leo2@example.test",
      "Leo, parent@example.test",
      "Leo, other@example.test",
      "Ada",
    ]);
  });

  it("lists a Cohort plan with no reservation and no class: a signed-in checkout or an admin grant", async () => {
    m.tables.plan_grants = [grant(1), grant(2, { source: "admin" })];
    m.tables.users = [user(1), user(2)];
    const list = await seatsToPlace(NOW);
    expect(list?.map((s) => s.id)).toEqual(["grant:g1", "grant:g2"]);
    expect(list?.[0]).toMatchObject({ userId: "uuid-1", paidAt: "2026-12-01T00:00:00Z" });
    expect(list?.[1]).toMatchObject({ userId: "uuid-2", paidAt: null });
  });

  it("MEDIUM 1: counts grants as the plan check does: the SAT cutoff for purchases only, and start and expiry", async () => {
    m.tables.plan_grants = [
      grant(1, { source: "admin" }), // a past SAT date does not end an admin grant
      grant(2), // a purchase past its SAT date has ended
      grant(3, { source: "admin", expires_at: "2026-11-30T00:00:00Z" }), // expired
      grant(4, { source: "admin", starts_at: "2026-12-10T00:00:00Z" }), // not started
    ];
    m.tables.users = [user(1, "2026-11-07"), user(2, "2026-11-07"), user(3), user(4)];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["grant:g1"]);
  });

  it("MEDIUM 3: a paid seat leaves the list once its student is in a running class", async () => {
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1" }),
      seat("s2", { clerk_user_id: "user_2" }),
      seat("s3"), // unclaimed: no account to place yet, stays listed
    ];
    m.tables.users = [user(1), user(2)];
    m.tables.cohort_members = [{ user_id: "uuid-1", left_at: null, cohort: running }];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s2", "s3"]);
  });

  it("leaves out a student in a running class, one with a reserved seat, and a revoked plan", async () => {
    m.tables.plan_grants = [
      grant(1),
      // the plan the placed seat wrote
      grant(3, { source_ref: "reservation:s3" }),
      grant(5, { revoked_at: "2026-12-02T00:00:00Z" }),
    ];
    m.tables.users = [user(1), user(3), user(5)];
    m.tables.cohort_members = [{ user_id: "uuid-1", left_at: null, cohort: running }];
    m.tables.seat_reservations = [seat("s3", { clerk_user_id: "user_3", status: "placed" })];
    expect(await seatsToPlace(NOW)).toEqual([]);
  });

  it("retake: a student granted the Cohort again after finishing a program is listed to place", async () => {
    const ended = { ...running, tier: "small_group", status: "completed" };
    // the first program's class, joined in December; the new grant began in May
    m.tables.plan_grants = [grant(1, { source: "admin", starts_at: "2027-05-01T00:00:00Z" })];
    m.tables.users = [user(1)];
    m.tables.cohort_members = [
      { user_id: "uuid-1", joined_at: "2026-12-05T00:00:00Z", left_at: null, cohort: ended },
    ];
    const may = new Date("2027-05-02T12:00:00Z");
    expect((await seatsToPlace(may))?.map((s) => s.id)).toEqual(["grant:g1"]);
    // once placed in a class for the retake, off the list again
    m.tables.cohort_members.push({
      user_id: "uuid-1",
      joined_at: "2027-05-02T00:00:00Z",
      left_at: null,
      cohort: { ...running, tier: "small_group", sat_date: "2027-08-28" },
    });
    expect(await seatsToPlace(may)).toEqual([]);
  });

  it("an old class never dates a Cohort bought again signed in: the new purchase is listed to place", async () => {
    // last fall's class (SAT Nov 7, left_at never set); the Cohort bought again in May, saved SAT Aug 28
    const fall = { ...running, tier: "small_group", status: "completed", sat_date: "2026-11-07" };
    m.tables.plan_grants = [
      grant(1, { starts_at: "2027-05-01T00:00:00Z", created_at: "2027-05-01T00:00:00Z" }),
    ];
    m.tables.users = [user(1, "2027-08-28")];
    m.tables.cohort_members = [
      { user_id: "uuid-1", joined_at: "2026-09-01T00:00:00Z", left_at: null, cohort: fall },
    ];
    expect((await seatsToPlace(new Date("2027-05-02T12:00:00Z")))?.map((s) => s.id)).toEqual([
      "grant:g1",
    ]);
  });

  it("review of PR 571: a purchase at 11 pm Central the Friday before counts until noon UTC the day after", async () => {
    // a signed-in Cohort bought Friday 2027-03-05 at 11 pm Central (already Saturday in UTC) for the
    // class whose SAT is that Saturday; the saved date is last fall's
    const bought = "2027-03-06T05:00:00Z";
    const march = { ...running, tier: "small_group", sat_date: "2027-03-06" };
    m.tables.plan_grants = [grant(1, { starts_at: bought, created_at: bought })];
    m.tables.users = [user(1, "2026-11-07")];
    // joined before the purchase, so the class does not count as placing this grant
    m.tables.cohort_members = [
      {
        user_id: "uuid-1",
        joined_at: "2027-01-10T00:00:00Z",
        left_at: null,
        cohort: { ...march, status: "completed", ended_at: "2027-03-01T00:00:00Z" },
      },
    ];
    expect((await seatsToPlace(new Date("2027-03-07T11:59:00Z")))?.map((s) => s.id)).toEqual([
      "grant:g1",
    ]);
    expect(await seatsToPlace(new Date("2027-03-07T12:00:00Z"))).toEqual([]);
  });

  it("review of PR 571: a seat with no paid_at still ends with its own program's SAT", async () => {
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1", program_id: "cohort-march-2027", paid_at: null }),
    ];
    m.tables.users = [user(1, null)];
    expect((await seatsToPlace(new Date("2027-03-07T11:59:00Z")))?.map((s) => s.id)).toEqual([
      "s1",
    ]);
    expect(await seatsToPlace(new Date("2027-03-07T12:00:00Z"))).toEqual([]);
  });

  it("review of PR 571: a seat claimed after its SAT is not listed, whenever its plan was written", async () => {
    // paid in November for March; the student first claimed it after the March SAT, no saved date
    m.tables.seat_reservations = [
      seat("s1", {
        clerk_user_id: "user_1",
        program_id: "cohort-march-2027",
        paid_at: "2026-11-20T00:00:00Z",
      }),
    ];
    m.tables.plan_grants = [
      grant(1, {
        source_ref: "reservation:s1",
        starts_at: "2027-03-10T15:00:00Z",
        created_at: "2027-03-10T15:00:00Z",
      }),
    ];
    m.tables.users = [user(1, null)];
    expect(await seatsToPlace(new Date("2027-03-10T16:00:00Z"))).toEqual([]);
  });

  it("a membership whose class could not be read lists the student, never hides them", async () => {
    m.tables.seat_reservations = [seat("s1", { clerk_user_id: "user_1" })];
    m.tables.plan_grants = [grant(2)];
    m.tables.users = [user(1), user(2)];
    m.tables.cohort_members = [
      { user_id: "uuid-1", joined_at: "2026-12-05T00:00:00Z", left_at: null, cohort: null },
      { user_id: "uuid-2", joined_at: "2026-12-05T00:00:00Z", left_at: null, cohort: null },
    ];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1", "grant:g2"]);
  });

  it("366 M1: a finished student never comes back: a seat for an ended program, a grant once placed", async () => {
    const ended = { ...running, tier: "small_group", status: "completed" };
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1", program_id: "cohort-march-2027" }),
      seat("s2", { clerk_user_id: "user_2", program_id: "cohort-march-2027" }),
    ];
    m.tables.plan_grants = [grant(3, { source: "admin" }), grant(4, { source: "admin" })];
    m.tables.users = [user(1), user(2), user(3), user(4)];
    m.tables.cohort_members = [
      { user_id: "uuid-1", left_at: null, cohort: ended },
      { user_id: "uuid-3", joined_at: "2026-12-05T00:00:00Z", left_at: null, cohort: ended },
      {
        user_id: "uuid-4",
        joined_at: "2026-12-05T00:00:00Z",
        left_at: "2027-01-10T00:00:00Z",
        cohort: { ...running, tier: "small_group" },
      },
    ];
    const after = new Date("2027-06-01T12:00:00Z");
    // the program is over: neither seat is listed; grants 3 and 4 were placed once: not listed
    expect(await seatsToPlace(after)).toEqual([]);
    // while the program runs, the seat whose student's class ended early is listed again to place
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1", "s2"]);
  });

  it("D1: a paid seat leaves once its purchase stops counting, as the plan check counts it", async () => {
    m.tables.seat_reservations = [
      // March cohort: its SAT (March 6) is over, though the program's nine weeks run to March 8
      seat("s1", { clerk_user_id: "user_1", program_id: "cohort-march-2027" }),
      seat("s2", { program_id: "cohort-march-2027" }), // the same, unclaimed
      // refunded: the plan it wrote was revoked, the seat itself still says paid
      seat("s3", { clerk_user_id: "user_3", program_id: "cohort-may-2027" }),
      // "Not sure" which cohort: follows the student's saved SAT date, which is over
      seat("s4", { clerk_user_id: "user_4", program_id: "undecided" }),
      // still counts: May cohort, plan written and current
      seat("s5", { clerk_user_id: "user_5", program_id: "cohort-may-2027" }),
      // still counts: paid, plan not written yet (the claim link writes it again)
      seat("s6", { clerk_user_id: "user_6", program_id: "cohort-may-2027" }),
    ];
    m.tables.plan_grants = [
      grant(3, { source_ref: "reservation:s3", revoked_at: "2027-02-01T00:00:00Z" }),
      grant(5, { source_ref: "reservation:s5" }),
    ];
    m.tables.users = [user(1), user(3), user(4, "2027-03-06"), user(5), user(6)];
    const list = await seatsToPlace(new Date("2027-03-07T18:00:00Z"));
    expect(list?.map((s) => s.id)).toEqual(["s5", "s6"]);
  });

  it("D1: a seat paid by checkout is matched to its plan by the checkout session", async () => {
    m.tables.seat_reservations = [
      seat("s1", {
        clerk_user_id: "user_1",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_1",
      }),
    ];
    m.tables.plan_grants = [
      grant(1, { source_ref: "cs_test_1", revoked_at: "2027-01-02T00:00:00Z" }),
    ];
    m.tables.users = [user(1)];
    expect(await seatsToPlace(new Date("2027-01-05T12:00:00Z"))).toEqual([]);
  });

  it("an old refunded seat does not hide the same student's later signed-in purchase", async () => {
    m.tables.seat_reservations = [
      // refunded: the plan it wrote was revoked
      seat("s1", { clerk_user_id: "user_1", program_id: "cohort-may-2027" }),
    ];
    m.tables.plan_grants = [
      grant(1, { id: "g-old", source_ref: "reservation:s1", revoked_at: "2026-11-20T00:00:00Z" }),
      // bought again through a signed-in checkout: no seat
      grant(1, { id: "g-new", source_ref: "cs_test_new" }),
    ];
    m.tables.users = [user(1, "2027-05-01", "ava@example.test")];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["grant:g-new"]);
  });

  it("a refunded unclaimed seat stops counting and does not hide a later signed-in purchase", async () => {
    m.tables.seat_reservations = [
      // paid by checkout, never claimed, then refunded: the plan its checkout wrote is revoked
      seat("s1", {
        parent_email: "ava@example.test",
        student_first_name: "Student1",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_old",
      }),
    ];
    m.tables.plan_grants = [
      grant(7, { id: "g-old", source_ref: "cs_test_old", revoked_at: "2026-11-20T00:00:00Z" }),
      // the student signs in and buys again: no seat
      grant(1, { id: "g-new", source_ref: "cs_test_new" }),
    ];
    m.tables.users = [user(1, "2027-05-01", "ava@example.test")];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["grant:g-new"]);
  });

  it("an unclaimed seat that is paid and not refunded still shows: the child has not signed up yet", async () => {
    m.tables.seat_reservations = [
      seat("s1", { program_id: "cohort-may-2027", stripe_checkout_session_id: "cs_test_1" }),
      seat("s2", { program_id: "cohort-may-2027" }), // no plan written yet
    ];
    // the checkout's plan, current, held by an account that is not a student here
    m.tables.plan_grants = [grant(8, { source_ref: "cs_test_1" })];
    m.tables.users = [];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1", "s2"]);
  });

  it("an old placed seat does not hide a later plan with no seat behind it (a retake)", async () => {
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1", status: "placed", program_id: "cohort-march-2027" }),
    ];
    m.tables.plan_grants = [
      grant(1, { id: "g-old", source_ref: "reservation:s1", created_at: "2026-11-01T00:00:00Z" }),
      // the admin grants the Cohort again for a retake: no new seat
      grant(1, {
        id: "g-retake",
        source: "admin",
        source_ref: null,
        created_at: "2027-04-01T00:00:00Z",
        starts_at: "2027-04-01T00:00:00Z",
      }),
    ];
    m.tables.users = [user(1, "2027-08-28")];
    const april = new Date("2027-04-02T12:00:00Z");
    expect((await seatsToPlace(april))?.map((s) => s.id)).toEqual(["grant:g-retake"]);
    // placed in a running class for the retake: off the list
    m.tables.cohort_members = [
      {
        user_id: "uuid-1",
        joined_at: "2027-04-02T00:00:00Z",
        left_at: null,
        cohort: { ...running, tier: "small_group", sat_date: "2027-08-28" },
      },
    ];
    expect(await seatsToPlace(april)).toEqual([]);
  });

  it("two paid seats for one student show as two rows: a second payment is for the founder to see", async () => {
    m.tables.seat_reservations = [
      seat("s1", { clerk_user_id: "user_1", program_id: "cohort-may-2027" }),
      seat("s2", { clerk_user_id: "user_1", program_id: "cohort-may-2027" }),
    ];
    m.tables.users = [user(1)];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1", "s2"]);
  });

  it("a claimed paid seat whose plan the webhook has not written yet is still listed", async () => {
    m.tables.seat_reservations = [
      seat("s1", {
        clerk_user_id: "user_1",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_slow",
      }),
    ];
    m.tables.users = [user(1)];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1"]);
  });

  it("siblings on one checkout: a refunded sibling does not borrow the other's current plan", async () => {
    m.tables.seat_reservations = [
      seat("s1", {
        clerk_user_id: "user_1",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_fam",
      }),
      seat("s2", {
        clerk_user_id: "user_2",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_fam",
      }),
    ];
    m.tables.plan_grants = [
      grant(1, { source_ref: "cs_test_fam", revoked_at: "2026-12-01T06:00:00Z" }),
      grant(2, { source_ref: "cs_test_fam" }),
    ];
    m.tables.users = [user(1), user(2)];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s2"]);
  });

  it("siblings on one checkout: a claimed seat whose own plan is not written yet stays listed", async () => {
    m.tables.seat_reservations = [
      seat("s1", {
        clerk_user_id: "user_1",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_fam",
      }),
      seat("s2", {
        clerk_user_id: "user_2",
        program_id: "cohort-may-2027",
        stripe_checkout_session_id: "cs_test_fam",
      }),
    ];
    // writing sibling 1's plan failed; sibling 2 was refunded
    m.tables.plan_grants = [
      grant(2, { source_ref: "cs_test_fam", revoked_at: "2026-12-01T06:00:00Z" }),
    ];
    m.tables.users = [user(1), user(2)];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1"]);
  });

  it("LOW 5: an unclaimed seat under the student's email and their signed-in plan show once", async () => {
    m.tables.seat_reservations = [
      seat("s1", { parent_email: "Ava@Example.test", student_first_name: "STUDENT1" }),
    ];
    m.tables.plan_grants = [grant(1)];
    m.tables.users = [user(1, "2027-03-13", "ava@example.test")];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1"]);
  });

  it("366 LOW 3: a sibling's seat on the same family email is not the signed-in student's", async () => {
    m.tables.seat_reservations = [
      seat("s1", { parent_email: "ava@example.test", student_first_name: "Sibling" }),
    ];
    m.tables.plan_grants = [grant(1)];
    m.tables.users = [user(1, "2027-03-13", "ava@example.test")];
    expect((await seatsToPlace(NOW))?.map((s) => s.id)).toEqual(["s1", "grant:g1"]);
  });

  it("LOW 4: any read that fails gives no list (a dash), never everyone or a double list", async () => {
    m.tables.plan_grants = [grant(1)];
    m.tables.users = [user(1)];
    for (const t of ["seat_reservations", "plan_grants", "users", "cohort_members"]) {
      m.failing = t;
      expect(await seatsToPlace(NOW)).toBeNull();
    }
  });
});
