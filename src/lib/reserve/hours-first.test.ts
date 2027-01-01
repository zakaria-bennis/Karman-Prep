// Private hours come before a Cohort seat (founder, 2026-12-29), at every step of Reserve: who is refused,
// what they read, and what is never refused (a seat already paid, and its installments).
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  seated: [] as string[],
  hours: {} as Record<string, { total: number; booked: number } | "fail">,
  create: vi.fn(),
  retrieve: vi.fn(),
  customer: vi.fn(async () => ({ id: "cus_new" })),
  alert: vi.fn(async () => {}),
  tell: vi.fn(async () => {}),
  ends: vi.fn(async (): Promise<string | null> => null),
  db: null as unknown,
  tables: {} as Record<string, Record<string, unknown>[]>,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: m.create,
  stripe: { checkout: { sessions: { retrieve: m.retrieve } }, customers: { create: m.customer } },
}));
vi.mock("@/lib/checkout/private-hours", () => ({
  hoursToUse: async (id: string) => {
    if (m.hours[id] === "fail") throw new Error("Synthetic");
    return m.hours[id] ?? null;
  },
}));
vi.mock("@/lib/checkout/package-rules", () => ({
  alertCohortOverPrivate: m.alert,
  endPlansForSeat: async () => {},
  endKeptPlans: async () => [],
}));
vi.mock("@/lib/billing/given-back", () => ({ seatWentBack: async () => false }));
vi.mock("@/lib/billing/installments-ended", () => ({ pauseIfUnpaid: async () => {} }));
vi.mock("@/lib/checkout/cohort-now", () => ({
  boughtCohort: async (id: string) => m.seated.includes(id),
  programEnded: (id: string | null) => id === "over",
}));
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant: async () => ({ ok: true }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => m.db }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "kid" }));
vi.mock("./ends-line", () => ({ seatEndsLine: m.ends }));
vi.mock("./remember", () => ({ rememberOnAccount: async () => {} }));
vi.mock("./notify", () => ({
  appUrl: () => "https://karman.test",
  describe: () => [],
  later: async (work: () => Promise<void>) => work(),
  referenceOf: (id: string) => id,
  tellFounder: m.tell,
  tellParents: async () => {},
  welcomeFamily: async () => {},
}));

import { fakeDb } from "@/lib/parent/fake-db.testkit";
import { hoursFirstWords, seatHoursFirst, stillPayable } from "./hours-first";
import { openPrograms } from "./programs";
import {
  checkoutReservation,
  paymentFor,
  saveDetails,
  settleReservation,
  startReservation,
} from "./service";

const SEAT = "11111111-1111-4111-8111-111111111111";
const LINK = "33333333-3333-4333-8333-333333333333";
const program = openPrograms(new Date())[0].id;
const KID = { clerkId: "c-kid", email: "dad@example.com" };
const DAD = { clerkId: "c-dad", email: "dad@example.com" };
const pay = { reservationId: SEAT, programId: program, payment: "full" };
const row = () => m.tables.seat_reservations[0];
const BY_KID = { clerkId: "c-kid", parentToken: "" };
const names = (studentFirst: string) => ({
  reservationId: SEAT,
  parentName: "Sam Doe",
  studentFirst,
  phone: "(512) 555-0142",
});

function start(over: Record<string, unknown> = {}) {
  m.tables = {
    users: [
      { id: "dad", clerk_id: "c-dad", role: "parent" },
      { id: "kid", clerk_id: "c-kid", role: "student", first_name: "Maya" },
      { id: "kid2", clerk_id: "c-kid2", role: "student", first_name: "Leo" },
    ],
    parent_student_links: [
      { parent_user_id: "dad", student_user_id: "kid" },
      { parent_user_id: "dad", student_user_id: "kid2" },
    ],
    seat_reservations: [
      {
        id: SEAT,
        status: "started",
        filled_by: "student",
        parent_email: "dad@example.com",
        parent_name: "Sam Doe",
        parent_phone: null,
        student_first_name: "Maya",
        program_id: program,
        payment_option: "full",
        claim_token: "22222222-2222-4222-8222-222222222222",
        parent_token: LINK,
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
const byDad = { filled_by: "parent", details: { buyer: "c-dad" } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  m.hours = {};
  m.create.mockResolvedValue({ id: "cs_test_new1", status: "open", client_secret: "new" });
  m.retrieve.mockResolvedValue({ id: "cs_test_first1", status: "open", client_secret: "first" });
  start();
});

describe("a student with hours to use", () => {
  it("starts no reservation and opens no payment, for the full price or the deposit", async () => {
    m.hours["c-kid"] = { total: 4, booked: 0 };
    m.tables.seat_reservations = [];
    const no = { ok: false, error: "hours", line: expect.stringContaining("4 private hours") };
    expect(await startReservation({ filledBy: "student", email: DAD.email }, KID)).toEqual(no);
    expect(m.tables.seat_reservations).toHaveLength(0);
    expect(m.tell).not.toHaveBeenCalled();
    start();
    for (const payment of ["full", "installments"])
      expect(await checkoutReservation({ ...pay, payment }, KID)).toEqual(no);
    expect(m.create).not.toHaveBeenCalled();
  });

  it("pays once every hour is used", async () => {
    expect(await checkoutReservation(pay, KID)).toMatchObject({ ok: true });
    expect(await paymentFor(SEAT)).toMatchObject({ state: "open" });
  });

  it("two tabs: hours bought while the payment page is open stop its pay button and the next load", async () => {
    expect(await stillPayable(SEAT, BY_KID, null)).toBe(true);
    m.hours["c-kid"] = { total: 1, booked: 1 };
    expect(await stillPayable(SEAT, BY_KID, null)).toBe(false);
    expect(await paymentFor(SEAT)).toMatchObject({
      state: "hours",
      first: { href: "/dashboard/student?page=schedule" },
    });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("two tabs: a plan bought meanwhile, which the seat would end, is said before the seat is paid", async () => {
    const line = "Your Pro plan ends once this is paid.";
    m.ends.mockResolvedValueOnce(line).mockResolvedValueOnce(line);
    expect(await stillPayable(SEAT, BY_KID, null)).toBe(false);
    expect(await stillPayable(SEAT, BY_KID, line)).toBe(true);
  });

  it("nothing is sold when the hours cannot be read", async () => {
    m.hours["c-kid"] = "fail";
    expect(await checkoutReservation(pay, KID)).toEqual({ ok: false, error: "server" });
    expect(await paymentFor(SEAT)).toMatchObject({ state: "trouble" });
    await expect(stillPayable(SEAT, BY_KID, null)).rejects.toThrow("Synthetic");
    expect(m.create).not.toHaveBeenCalled();
    // the names are kept all the same, so the family can be followed up
    expect(await saveDetails(names("Maya"), KID)).toMatchObject({ ok: true });
  });

  it("the pay button's question is answered as the page is: its account, or the parent's link", async () => {
    expect(await stillPayable(SEAT, { clerkId: null, parentToken: LINK }, null)).toBe(true);
    // anyone else hears the same "no" whatever the hours, which are not even read
    for (const hours of [null, { total: 4, booked: 0 }, "fail" as const]) {
      m.hours = hours ? { "c-kid": hours } : {};
      for (const clerkId of [null, "c-other"])
        expect(await stillPayable(SEAT, { clerkId, parentToken: "a-guess" }, null)).toBe(false);
    }
  });

  it("a parent on the seat's own link is not told how many", async () => {
    m.hours["c-kid"] = { total: 4, booked: 0 };
    const seen = await paymentFor(SEAT, "", LINK);
    expect(seen).toMatchObject({ state: "hours" });
    expect(JSON.stringify(seen && "first" in seen && seen.first)).not.toContain("4");
  });
});

describe("a parent with two students", () => {
  beforeEach(() => {
    m.hours["c-kid"] = { total: 3, booked: 1 };
  });

  it("is refused for the one with hours, by name, and not for the other", async () => {
    start({ ...byDad, student_first_name: null });
    expect(await saveDetails(names("maya "), DAD)).toEqual({
      ok: false,
      error: "hours",
      line: expect.stringContaining("3 private hours left, 1 already booked"),
    });
    expect(await checkoutReservation(pay, DAD)).toMatchObject({ ok: false, error: "hours" });
    expect(await saveDetails(names("Leo"), DAD)).toEqual({ ok: true, value: null });
    expect(await checkoutReservation(pay, DAD)).toMatchObject({ ok: true });
  });

  it("goes to that student's Schedule", async () => {
    start(byDad);
    expect(await seatHoursFirst(row() as never)).toMatchObject({
      headline: "Use Maya's private hours first",
      href: "/dashboard/parent?child=kid&page=schedule",
    });
  });

  it("one student with two connected accounts: the hours on either count", async () => {
    start(byDad);
    m.tables.users[2].first_name = "Maya";
    m.hours = { "c-kid2": { total: 2, booked: 0 } };
    expect(await seatHoursFirst(row() as never)).toMatchObject({
      href: "/dashboard/parent?child=kid2&page=schedule",
    });
  });

  it("a student who is not connected cannot be known yet, and is not refused", async () => {
    start({ ...byDad, student_first_name: "Ana" });
    expect(await checkoutReservation(pay, DAD)).toMatchObject({ ok: true });
  });
});

describe("a seat already paid", () => {
  beforeEach(() => {
    m.hours["c-kid"] = { total: 4, booked: 0 };
  });

  it("a payment that lands anyway keeps the seat, and the founder is told", async () => {
    const session = { id: "cs_test_first1", customer: "cus_1", metadata: { reservationId: SEAT } };
    expect(await settleReservation(session)).toBe("paid");
    expect(row()).toMatchObject({ status: "paid", clerk_user_id: "c-kid" });
    expect(m.alert).toHaveBeenCalledWith("c-kid", "cs_test_first1");
  });

  it("a deposit paid before the hours were bought stands: its page says paid, not refused", async () => {
    start({ status: "paid", payment_option: "installments", clerk_user_id: "c-kid" });
    expect(await paymentFor(SEAT)).toMatchObject({ state: "paid" });
  });

  it("so does a bank payment still on its way", async () => {
    m.retrieve.mockResolvedValue({
      id: "cs_test_first1",
      status: "complete",
      payment_status: "unpaid",
      payment_intent: { status: "processing" },
    });
    expect(await paymentFor(SEAT)).toMatchObject({ state: "clearing" });
  });
});

describe("the words", () => {
  const line = (total: number, booked = 0) => hoursFirstWords({ total, booked }).line;

  it("say how many hours and where to use them", () => {
    expect(line(4)).toBe(
      "You have 4 private hours left. Book and finish them in your Schedule, then come back to reserve a cohort seat."
    );
    expect(line(4, 2)).toContain("4 private hours left, 2 already booked.");
    expect(line(1)).toContain("You have 1 private hour left.");
  });

  it("ask for no booking when every hour is booked", () => {
    expect(line(2, 2)).toBe(
      "You have 2 private hours left, already booked in your Schedule. Once they're done, come back to reserve a cohort seat."
    );
    expect(line(1, 1)).toContain("Once it's done");
  });

  it("send half an hour, too short to book, to a person and not to the Schedule", () => {
    const first = hoursFirstWords({ total: 0.5, booked: 0 });
    expect(first.line).toContain("You have half an hour of private tutoring left");
    expect(first.href).toMatch(/^mailto:/);
  });
});

describe("one seat for each student (2027-01-01: a parent paid two deposits for one child)", () => {
  const no = { ok: false, error: "hours", line: expect.stringContaining("nothing to pay here") };
  const other = (over = {}) => {
    start(byDad);
    m.tables.seat_reservations.push({ ...row(), id: LINK, status: "paid", ...over });
  };
  beforeEach(() => {
    m.hours = {};
    m.seated = [];
  });

  it("a second seat under the same name is never named, opened or paid", async () => {
    other();
    expect(await saveDetails(names(" maya"), DAD)).toEqual(no);
    expect(await checkoutReservation(pay, DAD)).toEqual(no);
    expect(await stillPayable(SEAT, { clerkId: "c-dad", parentToken: "" }, null)).toBe(false);
    expect(await paymentFor(SEAT)).toMatchObject({
      state: "hours",
      first: { headline: expect.stringMatching(/^maya already has a seat$/i) },
    });
    expect(m.create).not.toHaveBeenCalled();
  });

  it("is sold for another student, or when the first was given back or its cohort is over", async () => {
    for (const over of [
      { student_first_name: "Leo" },
      { status: "cancelled" },
      { program_id: "over" },
      { details: { buyer: "c-other" } },
    ]) {
      other(over);
      expect(await checkoutReservation(pay, DAD)).toMatchObject({ ok: true });
    }
  });

  it("sees the seat a connected student bought themselves", async () => {
    start(byDad);
    m.seated = ["c-kid"];
    expect(await checkoutReservation(pay, DAD)).toEqual(no);
  });

  it("a student who has one reads so, whoever opens the page", async () => {
    start();
    m.seated = ["c-kid"];
    expect(await paymentFor(SEAT)).toMatchObject({
      first: { headline: "You already have a seat" },
    });
    expect(await paymentFor(SEAT, "", LINK)).toMatchObject({
      first: { headline: expect.stringContaining("already has a seat") },
    });
  });
});
