// A tutor's payout account: one for each Karman tutor, however often Set up is pressed, and none for a school's staff,
// whom Karman doesn't pay. No real Stripe call is made here. Invented people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const m = vi.hoisted(() => ({
  db: null as unknown as ReturnType<typeof memorySupabase>,
  made: new Map<string, string>(),
  create: vi.fn(),
  link: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["host", "localhost"]]) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ VIEWING: "viewing", viewingAs: async () => false }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "c-dana" }) }));
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => m.db.client }));
vi.mock("stripe", () => ({
  default: class {
    static createFetchHttpClient = () => ({});
    accounts = { create: m.create };
    accountLinks = { create: m.link };
  },
}));

import { actionStartOnboarding } from "./payment-actions";

const world = (more: Record<string, Record<string, unknown>[]> = {}) => {
  m.db = memorySupabase({
    users: [
      {
        id: "u-dana",
        clerk_id: "c-dana",
        role: "tutor",
        email: "dana@example.com",
        first_name: "Dana",
        last_name: "Reyes",
        stripe_connect_account_id: null,
        stripe_payouts_enabled: false,
      },
    ],
    school_members: [],
    ...more,
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_SECRET_KEY", "synthetic-not-a-key");
  m.made.clear();
  // Stripe answers the same key with the same account
  m.create.mockImplementation(async (_: unknown, opts?: { idempotencyKey?: string }) => {
    const key = opts?.idempotencyKey ?? `none-${m.made.size}`;
    if (!m.made.has(key)) m.made.set(key, `acct_${m.made.size + 1}`);
    return { id: m.made.get(key) };
  });
  m.link.mockImplementation(async (x: { account: string }) => ({ url: `https://s/${x.account}` }));
  world();
});

it("opens one account for a tutor, whatever is pressed at once and again later", async () => {
  const urls = await Promise.all([1, 2, 3].map(() => actionStartOnboarding()));
  expect(new Set(urls.map((u) => u.url))).toEqual(new Set(["https://s/acct_1"]));
  expect(m.made.size).toBe(1);
  m.create.mockClear();
  expect((await actionStartOnboarding()).url).toBe("https://s/acct_1");
  expect(m.create).not.toHaveBeenCalled();
});

it("goes on with the account another press saved first", async () => {
  m.create.mockImplementationOnce(async () => {
    m.db.tables.users[0].stripe_connect_account_id = "acct_first";
    return { id: "acct_late" };
  });
  expect((await actionStartOnboarding()).url).toBe("https://s/acct_first");
  expect(m.db.tables.users[0].stripe_connect_account_id).toBe("acct_first");
});

it("opens none for a school's staff", async () => {
  world({ school_members: [{ user_id: "u-dana", school_id: "s1", role: "teacher" }] });
  await expect(actionStartOnboarding()).rejects.toThrow("forbidden");
  expect(m.create).not.toHaveBeenCalled();
  // nor is one begun before finished
  m.db.tables.users[0].stripe_connect_account_id = "acct_old";
  await expect(actionStartOnboarding()).rejects.toThrow("forbidden");
  expect(m.link).not.toHaveBeenCalled();
});
