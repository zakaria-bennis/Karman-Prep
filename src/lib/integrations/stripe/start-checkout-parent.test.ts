// Pro pressed on Pricing by a parent: where they go, with the length they picked.
import { beforeEach, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  me: null as null | { id: string; role: string },
  links: [] as { student: { id: string; clerk_id: string } }[],
}));
vi.mock("server-only", () => ({}));
vi.mock("./client", () => ({
  getCheckoutPrice: async () => ({ id: "price_1" }),
  findCustomer: async () => null,
}));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@clerk/nextjs/server", () => ({
  currentUser: async () => ({ primaryEmailAddress: { emailAddress: "mari@example.com" } }),
}));
vi.mock("@/lib/analytics/server", () => ({ trackServer: vi.fn() }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: "free", sources: [] }) }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        order: () => query,
        maybeSingle: async () => ({ data: table === "users" ? db.me : null, error: null }),
        then: (done: (value: unknown) => unknown) =>
          done({ data: table === "parent_student_links" ? db.links : [], error: null }),
      };
      return query;
    },
  }),
}));
import { startCheckout } from "./start-checkout";

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", "made-up-secret");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
});

it("a parent of one goes straight to paying for them, with the length picked on Pricing", async () => {
  db.me = { id: "parent-uuid", role: "parent" };
  const id = "00000000-0000-4000-8000-000000000001";
  db.links = [{ student: { id, clerk_id: "user_ana" } }];
  const one = await startCheckout("user_parent", { plan: "pro", term: "year" });
  expect(!one.ok && one.redirect).toMatch(/^\/join\/pay\/[\w-]{44}\?term=year$/);
  db.links.push({ student: { id: id.replace(/1$/, "2"), clerk_id: "user_ben" } });
  const two = await startCheckout("user_parent", { plan: "pro", term: "year" });
  expect(!two.ok && two.redirect).toContain("term=year");
  expect(!two.ok && two.redirect).toContain("page=account");
});
