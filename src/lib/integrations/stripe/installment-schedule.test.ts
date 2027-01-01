import { beforeEach, expect, it, vi } from "vitest";

/**
 * A deposit's installment schedule is made once per checkout, however often Stripe's message comes:
 * the webhook may be answered with an error and sent again (reserve/service.ts settleReservation),
 * so making it a second time must find the first. Invented ids only.
 */
const s = vi.hoisted(() => ({
  schedules: [] as { id: string; metadata: Record<string, string> }[],
  create: vi.fn(async (input: { metadata: Record<string, string> }) => {
    const made = { id: `sub_sched_${s.schedules.length + 1}`, metadata: input.metadata };
    s.schedules.push(made);
    return made;
  }),
}));

vi.mock("./client", () => ({
  stripe: {
    subscriptionSchedules: {
      list: async () => ({ data: s.schedules }),
      create: s.create,
    },
    paymentIntents: { retrieve: async () => ({ payment_method: "pm_1" }) },
  },
  getCheckoutPrice: async () => ({ id: "price_installment" }),
}));
vi.mock("./prices", () => ({ cohortInstallmentSpecs: () => ({ installment: {} }) }));
vi.mock("./cohort-installments", () => ({
  cohortBillingAnchor: (_now: Date, start: string) => Date.parse(start) / 1000,
  cohortStartDate: (id?: string) => (id === "april-class" ? "2027-04-05" : "2027-03-01"),
}));

const alertOnce = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce }));

const canceled = vi.hoisted(() => ({ now: false }));
vi.mock("@/lib/billing/seat-canceled", () => ({
  canceledSeat: async () => (canceled.now ? { done: true } : null),
}));

import { NOT_RUNNING } from "@/lib/marketing/offer";
import { scheduleCohortInstallments } from "./installment-schedule";

const session = {
  id: "cs_test_deposit",
  customer: "cus_1",
  payment_intent: "pi_1",
  metadata: { reservationId: "r1", term: "installments" },
} as never;

beforeEach(() => {
  s.schedules = [];
  s.create.mockClear();
  alertOnce.mockClear();
  canceled.now = false;
});

it("a seat canceled in Admin before Stripe's message came is charged nothing more", async () => {
  canceled.now = true;
  expect(await scheduleCohortInstallments(session)).toBeNull();
  expect(s.create).not.toHaveBeenCalled();
});

it("makes the schedule once; the same checkout again gets the same schedule back", async () => {
  const first = await scheduleCohortInstallments(session);
  const again = await scheduleCohortInstallments(session);
  expect(again).toBe(first);
  expect(s.create).toHaveBeenCalledOnce();
});

it("starts on the first day of the student's own class, when the checkout names it", async () => {
  const placed = {
    ...(session as object),
    metadata: { userId: "u1", term: "installments", programId: "april-class" },
  } as never;
  await scheduleCohortInstallments(placed);
  expect(s.create.mock.calls[0][0]).toMatchObject({ start_date: Date.parse("2027-04-05") / 1000 });
});

it("schedules nothing for a class that does not run", async () => {
  const withdrawn = {
    ...(session as object),
    metadata: { reservationId: "r1", term: "installments", programId: NOT_RUNNING[0] },
  } as never;
  expect(await scheduleCohortInstallments(withdrawn)).toBeNull();
  expect(s.create).not.toHaveBeenCalled();
  // a reserved seat's own path tells the founder (reserve/service.ts)
  expect(alertOnce).not.toHaveBeenCalled();
});

it("tells the founder when a seat paid signed in is in a class that does not run", async () => {
  const withdrawn = {
    ...(session as object),
    metadata: { userId: "u1", term: "installments", programId: NOT_RUNNING[0] },
  } as never;
  expect(await scheduleCohortInstallments(withdrawn)).toBeNull();
  expect(s.create).not.toHaveBeenCalled();
  expect(alertOnce).toHaveBeenCalledExactlyOnceWith(
    "not-running:cs_test_deposit",
    "not-running",
    expect.anything()
  );
});
