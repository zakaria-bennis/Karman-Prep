// The answers after paying: the first ones reach the student's account, later ones only from the student.
// And a reservation whose parent's address changes gets new links.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  db: null as unknown,
  tables: {} as Record<string, Record<string, unknown>[]>,
  remember: vi.fn(async () => {}),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: vi.fn(),
  stripe: {},
}));
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant: vi.fn() }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => h.db }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "kid" }));
vi.mock("./remember", () => ({ rememberOnAccount: h.remember }));
vi.mock("./notify", () => ({
  appUrl: () => "https://k.test",
  describe: () => [],
  later: async (w: () => Promise<void>) => w(),
  referenceOf: (i: string) => i,
  tellFounder: async () => {},
}));
import { fakeDb } from "@/lib/parent/fake-db.testkit";
import { saveRegistration, startReservation } from "./service";

const ID = "11111111-1111-4111-8111-111111111111";
const CLAIM = "22222222-2222-4222-8222-222222222222";
const PARENT = "33333333-3333-4333-8333-333333333333";
const seat = () => h.tables.seat_reservations[0];
const answers = {
  token: CLAIM,
  startScore: "",
  goalScore: "1400",
  hardest: "math",
  times: ["sunday"],
  note: "",
};

beforeEach(() => {
  h.remember.mockClear();
  h.tables = {
    users: [{ id: "kid", clerk_id: "c-kid", role: "student" }],
    seat_reservations: [
      {
        id: ID,
        status: "paid",
        filled_by: "student",
        parent_email: "dana@example.com",
        claim_token: CLAIM,
        parent_token: PARENT,
        clerk_user_id: "c-kid",
        registered_at: null,
        stripe_checkout_session_id: null,
        details: { buyer: "c-kid" },
      },
    ],
  };
  h.db = fakeDb(h.tables, () => new Date("2026-12-30T12:00:00Z")).db;
});

it("puts the first answers on the student's account, whoever gave them", async () => {
  expect(await saveRegistration(answers, null)).toEqual({ ok: true, value: null });
  expect(h.remember).toHaveBeenCalledTimes(1);
});

it("then takes later answers there only from the student", async () => {
  seat().registered_at = "2026-12-29T12:00:00Z";
  expect((await saveRegistration(answers, null)).ok).toBe(true);
  expect((await saveRegistration(answers, "c-other")).ok).toBe(true);
  expect(h.remember).not.toHaveBeenCalled();
  expect((await saveRegistration(answers, "c-kid")).ok).toBe(true);
  expect(h.remember).toHaveBeenCalledTimes(1);
});

it("gives the seat new links with a new parent address, and keeps them with the same one", async () => {
  Object.assign(seat(), { status: "started", clerk_user_id: null });
  const buyer = { clerkId: "c-kid", email: "kid@example.com" };
  const ask = (email: string) => startReservation({ filledBy: "student", email }, buyer);
  expect(await ask("Dana@example.com")).toEqual({ ok: true, value: { id: ID } });
  expect(seat()).toMatchObject({ claim_token: CLAIM, parent_token: PARENT });
  expect(await ask("sam@example.com")).toEqual({ ok: true, value: { id: ID } });
  expect(seat().parent_email).toBe("sam@example.com");
  expect(seat().parent_token).not.toBe(PARENT);
  expect(seat().claim_token).not.toBe(CLAIM);
});
