import { beforeEach, describe, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({
  /** every seat payment at Stripe, open or not */
  open: [] as Record<string, unknown>[],
  closed: [] as string[],
  grants: [] as Record<string, unknown>[],
  deleted: [] as string[],
  plan: { sources: [] as { planId: string; kind: string }[], cohortOpens: undefined as unknown },
  alerts: [] as { key: string; subject: string }[],
  mails: [] as { to: string; subject: string; once?: string }[],
}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    checkout: {
      sessions: {
        list: async () => ({ data: s.open }),
        expire: async (id: string) => void s.closed.push(id),
      },
    },
  },
}));
vi.mock("@/lib/plans", () => ({ getPlan: async () => s.plan }));
vi.mock("@/lib/billing/alerts", () => ({
  alertUntilSent: async (key: string, _k: string, t: { subject: string }) =>
    void s.alerts.push({ key, subject: t.subject }),
  buyerOf: async () => ({
    name: "Ava Lee",
    email: "ava@example.com",
    phone: null,
    role: "student",
  }),
}));
vi.mock("@/lib/mail/send", () => ({
  sendMail: async (to: string, mail: { subject: string }, x: { once?: string }) =>
    void s.mails.push({ to, subject: mail.subject, once: x.once }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      let id = "";
      let deleting = false;
      const q: Record<string, unknown> = {
        select: () => q,
        delete: () => ((deleting = true), q),
        eq: (c: string, v: string) => ((id = c === "id" ? v : id), q),
        then: (done: (r: unknown) => unknown) => {
          if (deleting) s.deleted.push(id);
          return done({ data: s.grants, error: null });
        },
      };
      return q;
    },
  }),
}));
import { closeOpenSeats, lostTheSeat, seatPaidAlready, tellSeatPaidTwice } from "./cohort-twice";

const grant = (id: string, at: string, over = {}) => ({
  id,
  source_ref: `cs_${id}`,
  created_at: `2027-02-01T12:00:${at}Z`,
  revoked_at: null,
  ...over,
});
beforeEach(() => {
  Object.assign(s, { open: [], closed: [], grants: [], deleted: [], alerts: [], mails: [] });
  s.plan = { sources: [], cohortOpens: undefined };
});

it("closes only this student's own open seat payments", async () => {
  s.open = [
    { id: "a", status: "open", metadata: { planId: "cohort", userId: "kid" } },
    { id: "b", status: "open", metadata: { planId: "cohort", userId: "other" } },
    { id: "c", status: "open", metadata: { planId: "private-10", userId: "kid" } },
  ];
  expect(await closeOpenSeats("cus_1", "kid")).toBe(false);
  expect(s.closed).toEqual(["a"]);
});

it("knows a seat paid for whose message has not arrived, and not one given, refunded or old", async () => {
  const paid = (over = {}) => ({
    ...{ id: "cs_one", status: "complete", payment_status: "paid", created: Date.now() / 1000 },
    metadata: { planId: "cohort", userId: "kid" },
    ...over,
  });
  s.open = [paid()];
  expect(await closeOpenSeats("cus_1", "kid")).toBe(true);
  s.grants = [grant("one", "00", { revoked_at: "2027-02-02T12:00:00Z" })];
  expect(await closeOpenSeats("cus_1", "kid")).toBe(false);
  s.grants = [];
  s.open = [paid({ created: Date.now() / 1000 - 4 * 86_400 })];
  expect(await closeOpenSeats("cus_1", "kid")).toBe(false);
});

describe("a seat another payment holds", () => {
  it("counts once it is open, and while it waits for its first class", async () => {
    expect(await seatPaidAlready("kid", "cs_new")).toBe(false);
    s.plan.sources = [{ planId: "cohort", kind: "purchase" }];
    expect(await seatPaidAlready("kid", "cs_new")).toBe(true);
    s.plan = { sources: [], cohortOpens: { at: "2027-02-15" } };
    expect(await seatPaidAlready("kid", "cs_new")).toBe(true);
  });
  it("is not one the founder gave, and not this same payment told twice", async () => {
    s.plan.sources = [{ planId: "cohort", kind: "admin" }];
    expect(await seatPaidAlready("kid", "cs_new")).toBe(false);
    s.plan.sources = [{ planId: "cohort", kind: "purchase" }];
    s.grants = [grant("new", "00")];
    expect(await seatPaidAlready("kid", "cs_new")).toBe(false);
  });
});

describe("two payments in the same second", () => {
  it("keeps the first and takes the later one back", async () => {
    s.grants = [grant("one", "00"), grant("two", "01")];
    expect(await lostTheSeat("kid", "cs_one")).toBe(false);
    expect(s.deleted).toEqual([]);
    expect(await lostTheSeat("kid", "cs_two")).toBe(true);
    expect(s.deleted).toEqual(["two"]);
  });
  it("keeps exactly one when both were written at the same instant", async () => {
    s.grants = [grant("one", "00"), grant("two", "00")];
    expect([await lostTheSeat("kid", "cs_one"), await lostTheSeat("kid", "cs_two")]).toEqual([
      false,
      true,
    ]);
  });
  it("says so again when another copy of the message has taken it back already", async () => {
    s.grants = [grant("one", "00")];
    expect(await lostTheSeat("kid", "cs_two")).toBe(true);
  });
  it("leaves a seat alone whose other purchase was given back, or is an earlier season's", async () => {
    s.grants = [grant("one", "00", { revoked_at: "2027-02-01" }), grant("two", "01")];
    expect(await lostTheSeat("kid", "cs_two")).toBe(false);
    s.grants = [grant("one", "00", { created_at: "2026-09-01T12:00:00Z" }), grant("two", "01")];
    expect(await lostTheSeat("kid", "cs_two")).toBe(false);
  });
});

it("tells the founder to refund it and the family that it comes back, once per payment", async () => {
  await tellSeatPaidTwice({ id: "cs_two", amount_total: 99500 } as never, "kid");
  expect(s.alerts).toEqual([
    {
      key: "seat-paid-twice:cs_two",
      subject: "REFUND: a second payment for Ava's cohort seat, $995",
    },
  ]);
  expect(s.mails).toEqual([
    {
      to: "ava@example.com",
      subject: "Ava's seat was paid for twice",
      once: "seat-paid-twice:cs_two",
    },
  ]);
});
