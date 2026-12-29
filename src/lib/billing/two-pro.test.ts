// Two people paying for one student's Pro: the founder is told once, and nothing is canceled.
import { beforeEach, expect, it, vi } from "vitest";
import { fakeDb } from "@/lib/parent/fake-db.testkit";

const m = vi.hoisted(() => ({
  db: null as unknown,
  alert: vi.fn(
    async (_key: string, _kind: string, _text: { subject: string; lines: string[] }) => {}
  ),
}));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db }));
vi.mock("./alerts", () => ({
  alertUntilSent: m.alert,
  buyerOf: async () => ({
    name: "Maya Doe",
    email: "maya@example.com",
    phone: null,
    role: "student",
  }),
}));
import { alertSecondPro } from "./two-pro";

const plan = (id: string, over: Record<string, unknown> = {}) => ({
  user_id: "c-maya",
  plan_id: "pro",
  status: "active",
  stripe_subscription_id: id,
  ...over,
});
const holds = (...subscriptions: Record<string, unknown>[]) =>
  (m.db = fakeDb({ subscriptions }, () => new Date()).db);

beforeEach(() => vi.clearAllMocks());

it("tells the founder of a second live Pro, by one key whichever plan is recorded last", async () => {
  holds(plan("sub_kid", { status: "trialing" }), plan("sub_mom"));
  await alertSecondPro("c-maya", "sub_mom");
  await alertSecondPro("c-maya", "sub_kid");
  expect(m.alert.mock.calls.map((c) => c[0])).toEqual([
    "second-pro:sub_kid:sub_mom",
    "second-pro:sub_kid:sub_mom",
  ]);
  expect(m.alert.mock.calls[0][2].subject).toBe("Maya Doe has two Pro plans that both renew");
});

it("says nothing for one plan, an ended one, another student's or the tutor plan", async () => {
  holds(
    plan("sub_mom"),
    plan("sub_old", { status: "canceled" }),
    plan("sub_leo", { user_id: "c-leo" }),
    plan("sub_tutor", { plan_id: "tutor-affiliate" })
  );
  await alertSecondPro("c-maya", "sub_mom");
  expect(m.alert).not.toHaveBeenCalled();
});

it("throws when the founder could not be told, so Stripe sends the event again", async () => {
  holds(plan("sub_kid"), plan("sub_mom"));
  m.alert.mockRejectedValueOnce(new Error("email refused"));
  await expect(alertSecondPro("c-maya", "sub_mom")).rejects.toThrow("email refused");
});
