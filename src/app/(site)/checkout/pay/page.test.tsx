// What the payment page for a plan or a package says before it is paid about canceling it.
import { packageTerms } from "@/lib/checkout/package-words";
import { expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ pay: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "u" }) }));
vi.mock("@/lib/checkout/plan-pay", () => ({
  planPayment: m.pay,
  isPackage: (id: string) => id.startsWith("private"),
}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase({ users: [] }).client };
});
vi.mock("@/components/site/SitePage", () => ({ default: () => null }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/components/site/reserve/Paid", () => ({ default: () => null }));
vi.mock("@/components/site/reserve/PayStage", () => ({ default: () => null }));

import { STRIPE_PRICES } from "@/lib/integrations/stripe/prices";
import PlanPayPage from "./page";

const said = async (planId: string) => {
  const spec = STRIPE_PRICES.find((p) => p.planId === planId);
  m.pay.mockResolvedValue({ state: "open", spec, trialDays: 0, ends: null, clientSecret: "x" });
  const page = await PlanPayPage({ searchParams: Promise.resolve({ s: "cs_1" }) });
  return JSON.stringify(page, (k, v) => (k === "_owner" ? undefined : v));
};

it("a Private package: all but $95 comes back before the first session", async () => {
  for (const id of ["private-10", "private-20"])
    expect(await said(id)).toContain(
      "Pro opens the day you pay. If you cancel before the first session, you get everything back except $95. To cancel, write to billing@karmanprep.com."
    );
});

it("Pro has its own way to cancel, so it says nothing of the $95", async () => {
  expect(await said("pro")).not.toContain("$95");
});

it("says how long Pro stays open with a package, and nothing of a Cohort seat (founder, 2027-01-02)", () => {
  expect(packageTerms("Liam")).toBe(
    "It's one payment. It doesn't renew. Everything in Pro is open until Liam's SAT, and for longer while hours are left."
  );
  expect(packageTerms(null)).toMatch(/until your SAT, and for longer while hours are left\.$/);
});
