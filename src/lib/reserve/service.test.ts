// A paid seat and the parent's connection to the student are two separate things (review S7,
// 2026-12-01): paying, or holding the parents' link, never connects a parent to the student's
// account. The student says yes or no in their own Settings; the seat and the plan wait on neither.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { recordPurchaseGrant, tellFounder, welcomeFamily, tellParents, hold } = vi.hoisted(() => ({
  recordPurchaseGrant: vi.fn(async (_: unknown) => ({ ok: true })),
  tellFounder: vi.fn(async () => {}),
  welcomeFamily: vi.fn(async () => {}),
  tellParents: vi.fn(async () => {}),
  hold: { db: null as unknown, tables: {} as Record<string, Record<string, unknown>[]> },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: vi.fn(),
  stripe: {},
}));
/** Accounts deleted in Clerk. */
const closed = vi.hoisted(() => new Set<string>());
const clerk = vi.hoisted(() => ({ down: false }));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({
    users: {
      getUserList: async ({ userId }: { userId: string[] }) => {
        if (clerk.down) throw new Error("Clerk is away");
        return { data: userId.filter((id) => !closed.has(id)).map((id) => ({ id })) };
      },
    },
  }),
}));
const back = vi.hoisted(() => ({
  seatWentBack: vi.fn(async (_: string | null, _added?: () => Promise<boolean>) => false),
}));
vi.mock("@/lib/billing/given-back", () => back);
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant }));
const sentry = vi.hoisted(() => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@sentry/nextjs", () => sentry);
const overPrivate = vi.hoisted(() => vi.fn(async () => {}));
const endForSeat = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({
  alertCohortOverPrivate: overPrivate,
  endPlansForSeat: endForSeat,
}));
const cohort = vi.hoisted(() => ({ bought: false, paid: false, tell: vi.fn(async () => {}) }));
vi.mock("@/lib/checkout/cohort-now", () => ({ boughtCohort: async () => cohort.bought }));
vi.mock("@/lib/checkout/cohort-twice", () => ({
  tellTwoSeats: cohort.tell,
  seatPaidAlready: async () => cohort.paid,
}));
const pauseIfUnpaid = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/billing/installments-ended", () => ({ pauseIfUnpaid }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => hold.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => hold.db }));
vi.mock("@/lib/auth/ensure-user", () => ({
  ensureUserRow: async (clerkId: string) =>
    hold.tables.users.find((u) => u.clerk_id === clerkId)?.id ?? null,
}));
vi.mock("@/lib/parent/account", () => ({
  becomeParent: async (clerkId: string) => {
    const me = hold.tables.users.find((u) => u.clerk_id === clerkId);
    return me?.role === "parent" ? { ok: true, userId: me.id } : { ok: false, reason: "role" };
  },
}));
const sendMail = vi.hoisted(() => vi.fn(async (..._: unknown[]) => true));
vi.mock("@/lib/mail/send", () => ({ sendMail }));
vi.mock("./notify", () => ({
  appUrl: () => "https://karman.test",
  describe: () => [],
  later: async (work: () => Promise<void>) => work(),
  referenceOf: (id: string) => id.slice(0, 8),
  tellFounder,
  tellParents,
  welcomeFamily,
}));

import { fakeDb } from "@/lib/parent/fake-db.testkit";
import { claimsToAnswer, claimsWaiting, confirmInvite, declineInvite } from "@/lib/parent/invites";
import { claimReservation, joinAsParent, settleReservation } from "./service";
import { allPrograms } from "./programs";
import { NEXT_PROGRAMS, NOT_RUNNING } from "@/lib/marketing/offer";

const SEAT = "11111111-1111-4111-8111-111111111111";
const CLAIM = "22222222-2222-4222-8222-222222222222";
const PARENT_LINK = "33333333-3333-4333-8333-333333333333";
const now = new Date("2026-12-01T12:00:00.000Z");

const person = (id: string, role: string, first: string) => ({
  id,
  clerk_id: `c-${id}`,
  role,
  first_name: first,
  last_name: "Doe",
  email: `${id}@example.com`,
});

function start(filledBy: "parent" | "student", buyer: string) {
  hold.tables = {
    users: [
      person("kid", "student", "Maya"),
      person("dad", "parent", "Sam"),
      person("mom", "parent", "Rachel"),
      person("stranger", "parent", "Eve"),
    ],
    seat_reservations: [
      {
        id: SEAT,
        status: "started",
        filled_by: filledBy,
        parent_email: "dad@example.com",
        parent_phone: null,
        student_first_name: "Maya",
        program_id: null,
        payment_option: "full",
        claim_token: CLAIM,
        parent_token: PARENT_LINK,
        parent_clerk_ids: [],
        clerk_user_id: null,
        stripe_customer_id: "cus_1",
        stripe_checkout_session_id: "cs_test_1",
        details: { buyer },
      },
    ],
    parent_invites: [],
    parent_student_links: [],
  };
  hold.db = fakeDb(hold.tables, () => now).db;
}

const seat = () => hold.tables.seat_reservations[0];
const links = () => hold.tables.parent_student_links;
const db = () => hold.db as Parameters<typeof claimsToAnswer>[1];
const pay = () =>
  settleReservation({ id: "cs_test_1", metadata: { reservationId: SEAT }, customer: "cus_1" });

beforeEach(() => {
  vi.clearAllMocks();
  closed.clear();
  clerk.down = false;
});

it("the student gets the seat, and its parents are asked for, when Clerk does not answer", async () => {
  start("parent", "c-dad");
  await pay();
  clerk.down = true;
  expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
  expect(seat().clerk_user_id).toBe("c-kid");
  expect(hold.tables.parent_invites.map((i) => i.claimed_by_user_id)).toEqual(["dad"]);
});

it("tells the founder when the student had already bought a seat, and only then", async () => {
  start("parent", "c-dad");
  await pay();
  cohort.bought = true;
  expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
  cohort.bought = false;
  expect(cohort.tell).toHaveBeenCalledExactlyOnceWith("c-kid", seat().stripe_checkout_session_id);
});

describe("one seat on one account", () => {
  const OTHER = "44444444-4444-4444-8444-444444444444";
  const two = async (name: string) => {
    start("parent", "c-dad");
    await pay();
    const other = { ...seat(), id: "55555555-5555-4555-8555-555555555555", claim_token: OTHER };
    hold.tables.seat_reservations.push({
      ...other,
      student_first_name: name,
      stripe_checkout_session_id: "cs_test_2",
    });
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    recordPurchaseGrant.mockClear();
  };

  it("a sister's link opened on her brother's account leaves her seat open for her", async () => {
    await two("Ana");
    expect(await claimReservation(OTHER, "c-kid")).toBe("has-seat");
    expect(hold.tables.seat_reservations[1].clerk_user_id).toBeNull();
    expect(recordPurchaseGrant).not.toHaveBeenCalled();
    expect(cohort.tell).not.toHaveBeenCalled();
    hold.tables.users.push(person("ana", "student", "Ana"));
    expect(await claimReservation(OTHER, "c-ana")).toBe("claimed");
  });

  it("a first seat opened on an account with another name is asked about first", async () => {
    start("parent", "c-dad");
    await pay();
    seat().student_first_name = "Ana";
    expect(await claimReservation(CLAIM, "c-kid")).toBe("other-name");
    expect(seat().clerk_user_id).toBeNull();
    expect(recordPurchaseGrant).not.toHaveBeenCalled();
    expect(await claimReservation(CLAIM, "c-kid", true)).toBe("claimed");
  });

  it("a second seat for the same student: the founder hears, so the money can go back", async () => {
    await two("maya ");
    expect(await claimReservation(OTHER, "c-kid")).toBe("has-seat");
    expect(cohort.tell).toHaveBeenCalledExactlyOnceWith("c-kid", "cs_test_2");
  });

  it("a seat bought from the Plan screen counts; one sent back does not", async () => {
    start("parent", "c-dad");
    await pay();
    cohort.paid = true;
    expect(await claimReservation(CLAIM, "c-kid")).toBe("has-seat");
    cohort.paid = false;
    await two("Maya");
    seat().status = "cancelled";
    expect(await claimReservation(OTHER, "c-kid")).toBe("claimed");
  });
});

it("a parent who closed their account is not asked for, and leaves room on the seat", async () => {
  start("parent", "c-dad");
  await pay();
  expect(await joinAsParent(PARENT_LINK, "c-mom")).toBe("joined");
  expect(await joinAsParent(PARENT_LINK, "c-stranger")).toBe("full");
  closed.add("c-dad");
  expect(await joinAsParent(PARENT_LINK, "c-stranger")).toBe("joined");
  // still named, so deleting their data finds the seat
  expect(seat().parent_clerk_ids).toEqual(["c-dad", "c-mom", "c-stranger"]);
  await claimReservation(CLAIM, "c-kid");
  const asked = hold.tables.parent_invites.map((i) => i.claimed_by_user_id);
  expect(asked.sort()).toEqual(["mom", "stranger"]);
});

describe("a parent pays for the seat", () => {
  beforeEach(() => start("parent", "c-dad"));

  it("the payment completes and connects nobody", async () => {
    expect(await pay()).toBe("paid");
    expect(seat().status).toBe("paid");
    expect(seat().parent_clerk_ids).toEqual(["c-dad"]);
    expect(welcomeFamily).toHaveBeenCalledOnce();
    expect(links()).toEqual([]);
    expect(hold.tables.parent_invites).toEqual([]);
    // Stripe's message arriving a second time changes nothing
    expect(await pay()).toBe("already");
    expect(welcomeFamily).toHaveBeenCalledOnce();
  });

  it("in a class that does not run: the founder is told, and the family is not welcomed to it", async () => {
    seat().program_id = NOT_RUNNING[0];
    expect(await pay()).toBe("paid");
    expect(welcomeFamily).not.toHaveBeenCalled();
    expect(tellFounder).toHaveBeenCalledOnce();
    expect(tellFounder).toHaveBeenCalledWith(
      expect.stringContaining("a class that does not run"),
      expect.arrayContaining([expect.stringContaining("No installments were scheduled")]),
      "dad@example.com"
    );
  });

  it("paid on an older page: the seat becomes the class and the way of paying that were paid for", async () => {
    // the family went back and changed both after opening the page they then paid on
    const [first, second] = NEXT_PROGRAMS;
    Object.assign(seat(), { program_id: second.id, payment_option: "full" });
    const metadata = { reservationId: SEAT, programId: first.id, term: "installments" };
    await settleReservation({ id: "cs_test_0", metadata, customer: "cus_1" });
    expect(seat()).toMatchObject({
      status: "paid",
      program_id: first.id,
      payment_option: "installments",
    });
    // a checkout that names neither changes neither
    start("parent", "c-dad");
    await pay();
    expect(seat()).toMatchObject({ program_id: null, payment_option: "full" });
  });

  it("a seat on installments is checked for one that failed before the student took it", async () => {
    seat().payment_option = "installments";
    await pay();
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    expect(pauseIfUnpaid).toHaveBeenCalledWith("cs_test_1", "cus_1");
    expect(recordPurchaseGrant.mock.invocationCallOrder[0]).toBeLessThan(
      pauseIfUnpaid.mock.invocationCallOrder[0]
    );
  });

  it("a second checkout paid for the same seat is a duplicate the founder is told to refund", async () => {
    expect(await pay()).toBe("paid");
    // the same checkout again (Stripe's resend, or the payment page) is just "already"
    expect(await pay()).toBe("already");
    expect(tellFounder).not.toHaveBeenCalledWith(
      expect.stringContaining("REFUND"),
      expect.anything()
    );
    const second = await settleReservation({
      id: "cs_test_2",
      metadata: { reservationId: SEAT },
      customer: "cus_1",
      amount_total: 9500,
    });
    expect(second).toBe("duplicate");
    expect(sentry.captureMessage).toHaveBeenCalledWith(
      "cohort seat paid twice",
      expect.objectContaining({ extra: expect.objectContaining({ refund: "cs_test_2" }) })
    );
    expect(seat().stripe_checkout_session_id).toBe("cs_test_1");
    expect(tellFounder).toHaveBeenCalledWith(
      expect.stringContaining("REFUND"),
      expect.arrayContaining([expect.stringContaining("cs_test_2")])
    );
    // and the family that it comes back, once however often Stripe sends it
    expect(sendMail).toHaveBeenCalledExactlyOnceWith(
      seat().parent_email,
      expect.objectContaining({ subject: expect.stringContaining("paid for twice") }),
      { once: "seat-paid-twice:cs_test_2" }
    );
  });

  it("a seat that cannot be read after the paid update is an error for Stripe to retry, not missing", async () => {
    // the conditional update finds no started seat, and the read that follows fails
    const blip = { message: "connection reset" };
    const chain: Record<string, unknown> = {};
    for (const k of ["update", "select", "eq"]) chain[k] = () => chain;
    let reads = 0;
    chain.maybeSingle = async () =>
      reads++ === 0 ? { data: null, error: null } : { data: null, error: blip };
    hold.db = { from: () => chain };
    await expect(pay()).rejects.toBe(blip);
  });

  it("the student takes the seat and the plan; the parent only waits for an answer", async () => {
    await pay();
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    expect(seat().clerk_user_id).toBe("c-kid");
    expect(recordPurchaseGrant).toHaveBeenCalledWith(
      expect.objectContaining({ userId: "c-kid", planId: "cohort" })
    );
    // a claimed seat on top of Private hours is checked for the founder
    expect(overPrivate).toHaveBeenCalledWith("c-kid", expect.any(String));
    // and a Pro plan the account pays for ends, as on any Cohort purchase (2026-12-17)
    expect(endForSeat).toHaveBeenCalledWith("c-kid", seat().stripe_checkout_session_id ?? null);
    expect(links()).toEqual([]);
    expect((await claimsWaiting("dad", db(), now)).map((w) => w.studentFirstName)).toEqual([
      "Maya",
    ]);
    expect((await claimsToAnswer("kid", db(), now)).map((c) => c.name)).toEqual(["Sam Doe"]);
  });

  it("a repeat claim whose grant fails still goes to the portal, and Sentry hears of it", async () => {
    await pay();
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    recordPurchaseGrant.mockRejectedValueOnce(new Error("Plan grant could not be saved"));
    expect(await claimReservation(CLAIM, "c-kid")).toBe("yours");
    expect(sentry.captureException).toHaveBeenCalledOnce();
  });

  it("a claim whose plan could not be written gets its plan when the link is opened again", async () => {
    await pay();
    recordPurchaseGrant.mockRejectedValueOnce(new Error("Plan grant could not be saved"));
    await expect(claimReservation(CLAIM, "c-kid")).rejects.toThrow();
    expect(seat().clerk_user_id).toBe("c-kid");
    expect(await claimReservation(CLAIM, "c-kid")).toBe("yours");
    expect(recordPurchaseGrant).toHaveBeenCalledTimes(2);
    expect(recordPurchaseGrant).toHaveBeenLastCalledWith(
      expect.objectContaining({ userId: "c-kid", planId: "cohort", checkoutSessionId: "cs_test_1" })
    );
  });

  it("the seat's plan is written only while its payment stands", async () => {
    await pay();
    back.seatWentBack.mockResolvedValueOnce(true);
    expect(await claimReservation(CLAIM, "c-kid")).toBe("unpaid");
    expect(back.seatWentBack).toHaveBeenCalledWith("cs_test_1");
    expect(seat().clerk_user_id).toBeNull();
    expect(recordPurchaseGrant).not.toHaveBeenCalled();
    // Stripe could not be asked: nothing is written, and the link works again later
    back.seatWentBack.mockRejectedValueOnce(new Error("made-up failure"));
    await expect(claimReservation(CLAIM, "c-kid")).rejects.toThrow();
    expect(seat().clerk_user_id).toBeNull();
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    expect(recordPurchaseGrant).toHaveBeenCalledOnce();
    // a seat already claimed still opens the portal, and nothing is written again
    back.seatWentBack.mockResolvedValueOnce(true);
    expect(await claimReservation(CLAIM, "c-kid")).toBe("yours");
    expect(recordPurchaseGrant).toHaveBeenCalledOnce();
    // the same when Stripe cannot be asked, and Sentry hears of it
    back.seatWentBack.mockRejectedValueOnce(new Error("made-up failure"));
    expect(await claimReservation(CLAIM, "c-kid")).toBe("yours");
    expect(recordPurchaseGrant).toHaveBeenCalledOnce();
    expect(sentry.captureException).toHaveBeenCalledOnce();
  });

  it("a seat opened again says whether its plan was ever added to the account", async () => {
    await pay();
    await claimReservation(CLAIM, "c-kid");
    const added = async () => {
      back.seatWentBack.mockResolvedValueOnce(true);
      expect(await claimReservation(CLAIM, "c-kid")).toBe("yours");
      return back.seatWentBack.mock.lastCall![1]!();
    };
    hold.tables.plan_grants = [
      { id: "g0", user_id: "c-kid", source: "purchase", source_ref: "cs_test_other" },
    ];
    expect(await added()).toBe(false);
    hold.tables.plan_grants.push({
      id: "g1",
      user_id: "c-kid",
      source: "purchase",
      source_ref: "cs_test_1",
      revoked_at: "2026-12-02T00:00:00Z",
    });
    expect(await added()).toBe(true);
  });

  it("the student's yes connects the parent", async () => {
    await pay();
    await claimReservation(CLAIM, "c-kid");
    const [claim] = await claimsToAnswer("kid", db(), now);
    expect(await confirmInvite(claim.inviteId, "kid", db())).toBe("linked");
    expect(links()).toEqual([{ parent_user_id: "dad", student_user_id: "kid" }]);
  });

  it("the student's no leaves the parent unconnected, and the seat and plan as they were", async () => {
    await pay();
    await claimReservation(CLAIM, "c-kid");
    const [claim] = await claimsToAnswer("kid", db(), now);
    expect(await declineInvite(claim.inviteId, "kid", db(), now)).toBe(true);
    expect(links()).toEqual([]);
    expect(seat().status).toBe("paid");
    expect(seat().clerk_user_id).toBe("c-kid");
    expect(seat().parent_clerk_ids).toEqual(["c-dad"]);
    // opening the parents' link again does not connect them, or ask again
    expect(await joinAsParent(PARENT_LINK, "c-dad")).toBe("joined");
    expect(links()).toEqual([]);
    expect(await claimsToAnswer("kid", db(), now)).toEqual([]);
  });

  it("ignored, the parent stays unconnected", async () => {
    await pay();
    await claimReservation(CLAIM, "c-kid");
    // the question's last day is counted from the real clock when the seat is claimed, so "later" is too
    const later = new Date(Date.now() + 30 * 86_400_000);
    expect(links()).toEqual([]);
    expect(await claimsToAnswer("kid", db(), later)).toEqual([]);
  });

  it("a second parent, or anyone the link was forwarded to, also has to be accepted", async () => {
    await pay();
    await claimReservation(CLAIM, "c-kid");
    expect(await joinAsParent(PARENT_LINK, "c-stranger")).toBe("joined");
    expect(links()).toEqual([]);
    expect((await claimsToAnswer("kid", db(), now)).map((c) => c.name)).toEqual([
      "Sam Doe",
      "Eve Doe",
    ]);
    expect(await joinAsParent(PARENT_LINK, "c-mom")).toBe("full");
    expect(links()).toEqual([]);
  });
});

describe("a student pays for their own seat", () => {
  beforeEach(() => start("student", "c-kid"));

  it("gets the seat and the plan at once, with no parent involved", async () => {
    expect(await pay()).toBe("paid");
    expect(seat().clerk_user_id).toBe("c-kid");
    expect(recordPurchaseGrant).toHaveBeenCalledOnce();
    expect(links()).toEqual([]);
    expect(hold.tables.parent_invites).toEqual([]);
  });

  it("a parent who opens the parents' link afterwards waits for the student's yes", async () => {
    await pay();
    expect(await joinAsParent(PARENT_LINK, "c-mom")).toBe("joined");
    expect(links()).toEqual([]);
    expect((await claimsToAnswer("kid", db(), now)).map((c) => c.name)).toEqual(["Rachel Doe"]);
  });

  it("the parents' link does nothing before the seat is paid", async () => {
    expect(await joinAsParent(PARENT_LINK, "c-mom")).toBe("unpaid");
    expect(hold.tables.parent_invites).toEqual([]);
  });
});

describe("a seat paid from a bank once its SAT day has begun (review of PR 477, 2026-12-08)", () => {
  const LATE = "Late: landed on or after the SAT date.";
  const program = allPrograms().find((p) => !NOT_RUNNING.includes(p.id))!;
  /** The founder's sale lines for a bank payment that landed at `at` (seconds). */
  async function linesFor(at: number) {
    start("parent", "c-dad");
    seat().program_id = program.id;
    await settleReservation(
      { id: "cs_test_1", metadata: { reservationId: SEAT }, customer: "cus_1" },
      true,
      at
    );
    return (tellFounder.mock.calls.at(-1) as unknown as [string, string[]])[1];
  }

  it("says it is late when the money landed on the SAT day, in Central", async () => {
    // noon UTC on the SAT day is that morning in Central
    expect(await linesFor(Date.parse(`${program.satDate}T12:00:00Z`) / 1000)).toContain(LATE);
  });

  it("says nothing of lateness when it landed the evening before", async () => {
    // midnight UTC is the evening before in Central
    expect(await linesFor(Date.parse(`${program.satDate}T00:00:00Z`) / 1000)).not.toContain(LATE);
  });
});
