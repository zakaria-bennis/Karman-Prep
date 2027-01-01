// A cohort seat is sold only while its registration is open: through the close day, until midnight
// Central (founder, 2026-12-08). The first payment, a bank retry and the one-tap buttons all stop
// then; "not sure yet" stops when the last cohort closes. Fixed instants, Central time beside them.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  create: vi.fn(),
  retrieve: vi.fn(),
  customer: vi.fn(async () => ({ id: "cus_new" })),
  grant: vi.fn(async (_: unknown) => ({ ok: true })),
  db: null as unknown,
  tables: {} as Record<string, Record<string, unknown>[]>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: m.create,
  stripe: { checkout: { sessions: { retrieve: m.retrieve } }, customers: { create: m.customer } },
}));
vi.mock("@/lib/billing/given-back", () => ({ seatWentBack: async () => false }));
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant: m.grant }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/cohort-now", () => ({
  boughtCohort: async () => false,
  programEnded: () => false,
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  alertCohortOverPrivate: vi.fn(async () => {}),
  endKeptPlans: vi.fn(async () => []),
  endPlansForSeat: vi.fn(async () => {}),
}));
vi.mock("@/lib/onboarding/sat-date-check", () => ({ savedTestDateProblem: async () => null }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "kid" }));
vi.mock("./notify", () => ({
  appUrl: () => "https://karman.test",
  describe: () => [],
  later: async (work: () => Promise<void>) => work(),
  referenceOf: (id: string) => id.slice(0, 8),
  tellFounder: vi.fn(async () => {}),
  tellParents: vi.fn(async () => {}),
  welcomeFamily: vi.fn(async () => {}),
}));

import { fakeDb } from "@/lib/parent/fake-db.testkit";
import {
  checkoutReservation,
  claimReservation,
  openReservation,
  paymentFor,
  saveDetails,
  settleReservation,
  startReservation,
} from "./service";

const SEAT = "11111111-1111-4111-8111-111111111111";
const CLAIM = "22222222-2222-4222-8222-222222222222";
const FIRST = "cohort-may-2027"; // registration closes Monday 2027-02-22, through midnight Central
const FIRST_ENDS = Date.parse("2027-02-23T06:00:00Z");
const H = 3_600_000;

function start(over: Record<string, unknown> = {}, satTestDate: string | null = null) {
  m.tables = {
    users: [{ id: "kid", clerk_id: "c-kid", role: "student", sat_test_date: satTestDate }],
    seat_reservations: [
      {
        id: SEAT,
        status: "started",
        filled_by: "student",
        parent_email: "dad@example.com",
        parent_name: "Sam Doe",
        parent_phone: null,
        student_first_name: "Maya",
        program_id: FIRST,
        payment_option: "full",
        claim_token: CLAIM,
        parent_token: "33333333-3333-4333-8333-333333333333",
        parent_clerk_ids: [],
        clerk_user_id: null,
        stripe_customer_id: "cus_1",
        stripe_checkout_session_id: "cs_test_first1",
        details: { buyer: "c-kid" },
        ...over,
      },
    ],
  };
  m.db = fakeDb(m.tables, () => new Date()).db;
}
const at = (ms: number) => vi.setSystemTime(new Date(ms));
/** The seat's first checkout: open, or paid from a bank whose money never came. */
const open = { id: "cs_test_first1", status: "open", client_secret: "secret_first" };
const bankBounced = {
  id: "cs_test_first1",
  status: "complete",
  payment_status: "unpaid",
  payment_intent: { status: "requires_payment_method" },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ["Date"] });
  m.create.mockResolvedValue({
    id: "cs_test_new1234",
    status: "open",
    client_secret: "secret_new",
  });
  m.retrieve.mockResolvedValue(open);
  start();
});
afterEach(() => vi.useRealTimers());

describe("a second child, while the first child's bank payment is still on its way", () => {
  const KID = { clerkId: "c-kid", email: "dad@example.com" };
  const rows = () => m.tables.seat_reservations;
  const names = {
    reservationId: SEAT,
    parentName: "Sam Doe",
    studentFirst: "Leo",
    phone: "(512) 555-0142",
  };
  const again = () => startReservation({ filledBy: "student", email: "dad@example.com" }, KID);
  const sending = {
    id: "cs_test_first1",
    status: "complete",
    payment_status: "unpaid",
    payment_intent: { status: "processing" },
  };
  beforeEach(() => at(FIRST_ENDS - 48 * H));

  it("gets a reservation of its own, and the first keeps its seat until the money lands", async () => {
    m.retrieve.mockResolvedValue(sending);
    expect(await openReservation("c-kid")).toBeNull();
    const second = await again();
    expect(second).toMatchObject({ ok: true });
    expect(rows()).toHaveLength(2);
    expect(second.ok && second.value.id).not.toBe(SEAT);
    expect(
      await settleReservation({ ...sending, metadata: { reservationId: SEAT } } as never)
    ).toBe("paid");
    expect(rows()[0]).toMatchObject({ student_first_name: "Maya", status: "paid" });
  });

  it("neither the names nor the payment of the first can be changed", async () => {
    m.retrieve.mockResolvedValue(sending);
    expect(await saveDetails(names, KID)).toEqual({ ok: false, error: "invalid" });
    expect(
      await checkoutReservation({ reservationId: SEAT, programId: FIRST, payment: "full" }, KID)
    ).toEqual({ ok: false, error: "invalid" });
    expect(m.create).not.toHaveBeenCalled();
    expect(rows()[0]).toMatchObject({
      student_first_name: "Maya",
      stripe_checkout_session_id: "cs_test_first1",
    });
  });

  it("a failed bank payment, or a checkout never paid, is carried on with as before", async () => {
    for (const session of [bankBounced, open]) {
      m.retrieve.mockResolvedValue(session);
      expect(await openReservation("c-kid")).toMatchObject({ id: SEAT });
      expect(await again()).toEqual({ ok: true, value: { id: SEAT } });
      expect(await saveDetails(names, KID)).toMatchObject({ ok: true });
    }
    expect(rows()).toHaveLength(1);
  });

  it("changes nothing when Stripe cannot be asked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.retrieve.mockRejectedValue(new Error("no answer"));
    expect(await saveDetails(names, KID)).toEqual({ ok: false, error: "server" });
    expect(await again()).toMatchObject({ ok: true });
    expect(rows()).toHaveLength(2);
    expect(rows()[0]).toMatchObject({ student_first_name: "Maya" });
  });
});

describe("the first payment for a seat", () => {
  const seat = (programId: string) => ({ reservationId: SEAT, programId, payment: "full" });
  const KID = { clerkId: "c-kid" };

  it("opens only for the account that made the reservation", async () => {
    at(FIRST_ENDS - 25 * H);
    const someone = { clerkId: "c-someone" };
    expect(await checkoutReservation(seat(FIRST), someone)).toEqual({
      ok: false,
      error: "invalid",
    });
    const names = { reservationId: SEAT, parentName: "Mari O'Neil", studentFirst: "Amira" };
    const details = { ...names, phone: "(512) 555-0142" };
    expect(await saveDetails(details, someone)).toEqual({ ok: false, error: "invalid" });
    expect(m.tables.seat_reservations[0].student_first_name).toBe("Maya");
    expect(m.create).not.toHaveBeenCalled();
    // and the account itself is not stopped
    expect(await saveDetails(details, KID)).toMatchObject({ ok: true });
    expect(m.tables.seat_reservations[0].student_first_name).toBe("Amira");
    // a name that is a swear word is refused, and the one there stays
    const rude = { ...details, studentFirst: "Shit" };
    expect(await saveDetails(rude, KID)).toEqual({ ok: false, error: "name" });
    expect(m.tables.seat_reservations[0].student_first_name).toBe("Amira");
  });

  it("25 hours before registration closes: opened with Stripe's own 24 hours", async () => {
    at(FIRST_ENDS - 25 * H);
    expect(await checkoutReservation(seat(FIRST), KID)).toMatchObject({ ok: true });
    expect(m.create.mock.calls[0][0]).not.toHaveProperty("expiresAt");
  });

  it("10 hours before: opened, and it stops taking payment at the close", async () => {
    at(FIRST_ENDS - 10 * H);
    expect(await checkoutReservation(seat(FIRST), KID)).toMatchObject({ ok: true });
    expect(m.create.mock.calls[0][0]).toMatchObject({ expiresAt: FIRST_ENDS / 1000 });
  });

  it("20 minutes before, and after: closed (the words the form already has)", async () => {
    at(FIRST_ENDS - 20 * 60_000);
    expect(await checkoutReservation(seat(FIRST), KID)).toEqual({ ok: false, error: "closed" });
    at(FIRST_ENDS + 30 * 60_000); // Feb 23, 00:30 Central
    expect(await checkoutReservation(seat(FIRST), KID)).toEqual({ ok: false, error: "closed" });
    expect(m.create).not.toHaveBeenCalled();
  });

  it('"Not sure yet" sells while a cohort is open, never once the last has closed', async () => {
    at(FIRST_ENDS + H); // the first closed; June open
    expect(await checkoutReservation(seat("undecided"), KID)).toMatchObject({ ok: true });
    at(Date.parse("2028-03-28T05:30:00Z")); // the last one closed at midnight Central (CDT)
    expect(await checkoutReservation(seat("undecided"), KID)).toEqual({
      ok: false,
      error: "closed",
    });
    expect(m.create).toHaveBeenCalledTimes(1);
  });
});

describe("the payment page after registration closes", () => {
  it("a bank retry opens no new payment", async () => {
    m.retrieve.mockResolvedValue(bankBounced);
    at(FIRST_ENDS + 30 * 60_000);
    expect(await paymentFor(SEAT)).toBeNull();
    expect(m.create).not.toHaveBeenCalled();
  });

  it("a page still open is not shown, and opens no one-tap checkout", async () => {
    m.retrieve.mockResolvedValue(open);
    at(FIRST_ENDS + 30 * 60_000);
    expect(await paymentFor(SEAT)).toBeNull();
    expect(m.create).not.toHaveBeenCalled();
  });

  it('"Not sure yet" with no cohort open: not shown', async () => {
    start({ program_id: "undecided" });
    m.retrieve.mockResolvedValue(open);
    at(Date.parse("2028-03-28T05:30:00Z"));
    expect(await paymentFor(SEAT)).toBeNull();
  });

  it("a seat already paid still says paid", async () => {
    m.retrieve.mockResolvedValue({ ...open, status: "complete", payment_status: "paid" });
    at(FIRST_ENDS + 30 * 60_000);
    expect(await paymentFor(SEAT)).toMatchObject({ state: "paid" });
  });

  it("before it closes: the retry and the one-tap checkout stop at the close", async () => {
    m.retrieve.mockResolvedValue(bankBounced);
    at(FIRST_ENDS - 10 * H);
    expect(await paymentFor(SEAT)).toMatchObject({ state: "open", retried: true });
    expect(m.create).toHaveBeenCalledTimes(2); // the new checkout, then the one-tap one
    for (const [args] of m.create.mock.calls)
      expect(args).toMatchObject({ expiresAt: FIRST_ENDS / 1000 });
    expect(m.create.mock.calls[1][0]).toMatchObject({ tap: true });
  });

  it("brings a parent who came by their own link back by it, and nobody else", async () => {
    const parent = "33333333-3333-4333-8333-333333333333";
    m.retrieve.mockResolvedValue(bankBounced);
    at(FIRST_ENDS - 10 * H);
    await paymentFor(SEAT, "", parent);
    for (const [args] of m.create.mock.calls)
      expect(args.returnUrl).toBe(
        `https://karman.test/reserve/pay?id=${SEAT}&p=${parent}&s={CHECKOUT_SESSION_ID}`
      );
    m.create.mockClear();
    await paymentFor(SEAT, "", "a-guess");
    for (const [args] of m.create.mock.calls) expect(args.returnUrl).not.toContain("&p=");
    expect(m.create).toHaveBeenCalled();
  });
});

describe("the SAT date the seat puts on the account", () => {
  const claim = async () => {
    m.tables.seat_reservations[0].status = "paid";
    expect(await claimReservation(CLAIM, "c-kid")).toBe("claimed");
    return m.tables.users[0];
  };
  beforeEach(() => at(Date.parse("2026-12-10T18:00:00Z")));

  it("replaces a date that has passed with the cohort's SAT", async () => {
    start({}, "2026-12-05");
    expect(await claim()).toMatchObject({ sat_test_date: "2027-05-01", test_type: "sat" });
  });

  it("fills an empty one, and keeps one still ahead", async () => {
    start({}, null);
    expect(await claim()).toMatchObject({ sat_test_date: "2027-05-01" });
    start({}, "2027-06-05");
    expect(await claim()).toMatchObject({ sat_test_date: "2027-06-05" });
  });
  it("keeps a saved date through its own test day", async () => {
    at(Date.parse("2026-12-05T18:00:00Z")); // Dec 5, noon CST: the saved SAT's own day
    start({}, "2026-12-05");
    expect(await claim()).toMatchObject({ sat_test_date: "2026-12-05" });
  });

  it("never saves the cohort's SAT once that SAT's day has begun in Central", async () => {
    at(Date.parse("2027-05-01T05:30:00Z")); // May 1, 00:30 CDT
    start({}, null);
    expect((await claim()).sat_test_date ?? null).toBeNull();
  });
});
