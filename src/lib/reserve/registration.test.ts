// The answers after paying: the first ones reach the student's account, later ones only from the student.
// And a reservation whose parent's address changes gets new links.
import { beforeEach, expect, it, vi } from "vitest";
const h = vi.hoisted(() => ({
  db: null as unknown,
  tables: {} as Record<string, Record<string, unknown>[]>,
  remember: vi.fn(async () => {}),
  /** What happens on the seat between its read and its write. */
  meanwhile: vi.fn(),
  customer: vi.fn(async (..._: unknown[]) => ({})),
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  createReservationCheckoutSession: vi.fn(),
  stripe: { customers: { update: h.customer } },
}));
vi.mock("@/lib/plans/resolve", () => ({ recordPurchaseGrant: vi.fn() }));
vi.mock("@/lib/checkout/private-hours", () => ({ hoursToUse: async () => null }));
vi.mock("@/lib/checkout/package-rules", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => h.db }));
vi.mock("@/lib/school/db", () => ({ untypedAdmin: () => h.db }));
vi.mock("@/lib/auth/ensure-user", () => ({ ensureUserRow: async () => "kid" }));
vi.mock("./remember", () => ({ rememberOnAccount: h.remember }));
vi.mock("./checkout-made", () => ({ checkoutMade: async () => (h.meanwhile(), "free") }));
vi.mock("./notify", () => ({
  appUrl: () => "https://k.test",
  describe: () => [],
  later: async (w: () => Promise<void>) => w(),
  referenceOf: (i: string) => i,
  tellFounder: async () => {},
}));
import { fakeDb } from "@/lib/parent/fake-db.testkit";
import { saveRegistration } from "./registration";
import { startReservation } from "./service";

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
  h.meanwhile.mockReset();
  h.customer.mockClear();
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
  for (const by of [null, "c-other"])
    expect(await saveRegistration({ ...answers, startScore: "900" }, by)).toEqual({
      ok: false,
      error: "student",
    });
  expect(h.remember).not.toHaveBeenCalled();
  expect(seat()).toMatchObject({ registered_at: "2026-12-29T12:00:00Z" });
  expect(seat().start_score).toBeUndefined();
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

it("keeps a seat's links and address when its payment lands first, and starts another", async () => {
  Object.assign(seat(), { status: "started", clerk_user_id: null });
  h.meanwhile.mockImplementation(() => void Object.assign(seat(), { status: "paid" }));
  const buyer = { clerkId: "c-kid", email: "kid@example.com" };
  const made = await startReservation({ filledBy: "student", email: "sam@example.com" }, buyer);
  expect(made.ok && made.value.id).not.toBe(ID);
  expect(seat()).toMatchObject({
    parent_email: "dana@example.com",
    claim_token: CLAIM,
    parent_token: PARENT,
  });
  expect(h.tables.seat_reservations).toHaveLength(2);
});

it("says so when the seat could not be read or written, and writes nothing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const down = { data: null, error: { message: "down" } };
  const real = h.db as { from: (t: string) => Record<string, unknown> };
  h.db = {
    from: (t: string) => ({
      ...real.from(t),
      select: () => ({ eq: () => ({ maybeSingle: async () => down }) }),
    }),
  };
  expect(await saveRegistration(answers, "c-kid")).toEqual({ ok: false, error: "server" });
  expect(seat().registered_at).toBeNull();
  // the address of an open one, while the database refuses the write
  Object.assign(seat(), { status: "started", clerk_user_id: null });
  const refused = () => ({ eq: refused, select: refused, maybeSingle: async () => down });
  h.db = { from: (t: string) => ({ ...real.from(t), update: refused }) };
  const buyer = { clerkId: "c-kid", email: "kid@example.com" };
  expect(await startReservation({ filledBy: "student", email: "sam@example.com" }, buyer)).toEqual({
    ok: false,
    error: "server",
  });
});

it("takes no answers for a student who was deleted", async () => {
  h.tables.users[0].email = "deleted-kid@deleted.invalid";
  for (const by of [null, "c-kid"])
    expect(await saveRegistration(answers, by)).toEqual({ ok: false, error: "invalid" });
  expect(seat().registered_at).toBeNull();
});

it("moves the Stripe customer to the new parent address, or lets one go that is not there", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  Object.assign(seat(), { status: "started", clerk_user_id: null, stripe_customer_id: "cus_1" });
  const buyer = { clerkId: "c-kid", email: "kid@example.com" };
  const ask = (email: string) => startReservation({ filledBy: "student", email }, buyer);
  await ask("dana@example.com");
  expect(h.customer).not.toHaveBeenCalled();
  h.customer.mockRejectedValueOnce(new Error("away"));
  expect(await ask("sam@example.com")).toEqual({ ok: false, error: "server" });
  expect(seat()).toMatchObject({ parent_email: "dana@example.com", claim_token: CLAIM });
  expect((await ask("sam@example.com")).ok).toBe(true);
  expect(h.customer).toHaveBeenLastCalledWith("cus_1", { email: "sam@example.com" });
  expect(seat()).toMatchObject({ parent_email: "sam@example.com", stripe_customer_id: "cus_1" });
  h.customer.mockRejectedValueOnce({ code: "resource_missing" });
  expect((await ask("lee@example.com")).ok).toBe(true);
  expect(seat()).toMatchObject({ parent_email: "lee@example.com", stripe_customer_id: null });
});
