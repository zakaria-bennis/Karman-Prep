import { beforeEach, describe, expect, it, vi } from "vitest";

const t = vi.hoisted(() => ({
  event: null as null | { type: string; data: { id: string } },
  clerk: {} as Record<string, unknown>,
  user: null as null | { id: string; role: string },
  plans: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  erased: false,
  updateError: null as null | { message: string },
  stripe: vi.fn(async () => ({})),
  alert: vi.fn(async (..._: unknown[]) => undefined),
  closeInvites: vi.fn(async (..._: unknown[]) => undefined),
}));
vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/webhooks", () => ({
  verifyWebhook: async () => {
    if (!t.event) throw new Error("bad signature");
    return t.event;
  },
}));
vi.mock("@clerk/nextjs/server", () => ({
  clerkClient: async () => ({ users: { getUser: async () => t.clerk } }),
}));
vi.mock("@/lib/billing/alerts", () => ({ alertUntilSent: t.alert }));
// each has its own tests (src/lib/auth/clerk-closed.test.ts)
vi.mock("@/lib/parent/closed", () => ({ closeParentInvites: t.closeInvites }));
vi.mock("@/lib/mail/stops", () => ({ closedAccount: async () => {} }));
vi.mock("@/lib/student-email/settings", () => ({ stopStudentEmail: async () => {} }));
vi.mock("@/lib/session-reminders/settings", () => ({ stopSessionReminders: async () => {} }));
vi.mock("@/lib/school/only-admin", () => ({ onlySchoolAdmin: async () => false }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: {
    subscriptions: { update: t.stripe, retrieve: async (id: string) => ({ id, metadata: {} }) },
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      delete: () => ({
        eq: () =>
          Object.assign(Promise.resolve({ error: null }), {
            select: async () => ({ data: [], error: null }),
          }),
      }),
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: t.user, error: null }),
          in: async () => ({ data: table === "subscriptions" ? t.plans : [], error: null }),
        }),
      }),
      update: (row: Record<string, unknown>) => ({
        eq: () => ({
          // only a record that was not erased takes the change
          is: async (column: string) => {
            if (column === "erased_at" && !t.erased) t.updates.push(row);
            return { error: t.updateError };
          },
        }),
      }),
    }),
  }),
}));
import { POST } from "./route";

const post = () =>
  POST(new Request("https://x.test/api/webhooks/clerk", { method: "POST" }) as never);
const account = (status: string) => ({
  firstName: "Maya",
  lastName: null,
  primaryEmailAddressId: "a",
  emailAddresses: [{ id: "a", emailAddress: "new@example.com", verification: { status } }],
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "made-up");
  Object.assign(t, { event: null, user: { id: "u1", role: "student" }, plans: [], updates: [] });
  t.updateError = null;
  t.erased = false;
});

describe("the Clerk webhook", () => {
  it("does nothing without its secret, and refuses a request Clerk did not sign", async () => {
    expect((await post()).status).toBe(400);
    vi.stubEnv("CLERK_WEBHOOK_SIGNING_SECRET", "");
    expect((await post()).status).toBe(404);
    expect(t.updates).toEqual([]);
  });

  it("writes nothing onto a record that was erased", async () => {
    t.event = { type: "user.updated", data: { id: "user_1" } };
    t.clerk = account("verified");
    t.erased = true;
    expect((await post()).status).toBe(200);
    expect(t.updates).toEqual([]);
  });

  it("saves a changed email only once Clerk has verified it", async () => {
    t.event = { type: "user.updated", data: { id: "user_1" } };
    t.clerk = account("unverified");
    await post();
    t.clerk = account("verified");
    expect((await post()).status).toBe(200);
    expect(t.updates).toEqual([
      { first_name: "Maya" },
      { email: "new@example.com", first_name: "Maya" },
    ]);
  });

  it("asks Clerk to send it again when our database refuses", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    t.event = { type: "user.updated", data: { id: "user_1" } };
    t.clerk = account("verified");
    t.updateError = { message: "down" };
    expect((await post()).status).toBe(500);
  });

  it("ends a deleted account's monthly plan, leaves a Cohort to the founder, and says so", async () => {
    t.event = { type: "user.deleted", data: { id: "user_1" } };
    t.plans = [
      { plan_id: "pro", stripe_subscription_id: "sub_1", cancel_at_period_end: false },
      { plan_id: "cohort", stripe_subscription_id: "sub_2", cancel_at_period_end: false },
    ];
    expect((await post()).status).toBe(200);
    expect(t.stripe.mock.calls).toEqual([["sub_1", { cancel_at_period_end: true }]]);
    expect(t.closeInvites).toHaveBeenCalledWith("u1");
    const lines = (t.alert.mock.calls[0][2] as { lines: string[] }).lines.join(" ");
    expect(lines).toContain("never renew: pro");
    expect(lines).toContain("for you to decide: cohort");
  });
});
