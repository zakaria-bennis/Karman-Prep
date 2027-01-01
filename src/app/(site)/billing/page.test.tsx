// @vitest-environment jsdom
// Billing after a checkout that broke on the way to payment (website sweep, 2026-12-09): the page's own
// line for the known code only, and a student carried on to Settings, Plan with the plan and the code.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";

const m = vi.hoisted(() => ({
  role: "parent" as string,
  students: 0,
  redirectedTo: null as string | null,
}));
vi.mock("@/lib/live-words/load", () => ({ liveWords: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    m.redirectedTo = to;
    throw new Error("NEXT_REDIRECT");
  },
}));
vi.mock("@/components/site/SitePage", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/site/deal/PricingPage", () => ({
  default: ({ top }: { top: ReactNode }) => <div>{top}</div>,
}));
vi.mock("@/components/site/deal/PlanNow", () => ({ default: () => null }));
vi.mock("@/components/site/deal/pricing-data", () => ({ pricingData: () => ({}) }));
vi.mock("@/components/site/display-font", () => ({ fraunces: { variable: "" } }));
vi.mock("@/components/site/home/fonts", () => ({ litFonts: "" }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "user_invented" }) }));
vi.mock("@/lib/supabase/queries/admin", () => ({
  resolveEffectiveClerkId: async () => ({ clerkId: "user_invented", isImpersonating: false }),
  resolveEffectiveRole: async () => m.role,
}));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => {
    const q: Record<string, unknown> = {};
    for (const k of ["from", "select", "eq", "order", "limit"]) q[k] = () => q;
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({ data: Array(m.students).fill({ id: "l", plan_id: null }) }).then(ok);
    return q;
  },
}));

import BillingPage from "./page";

const open = async (params: Record<string, string>) =>
  render(await BillingPage({ searchParams: Promise.resolve(params) }));

afterEach(() => {
  cleanup();
  m.role = "parent";
  m.students = 0;
  m.redirectedTo = null;
});

describe("/billing after checkout broke", () => {
  it("says its own 'could not open' line for the known code", async () => {
    await open({ plan: "pro", term: "quarter", said: "checkout-failed" });
    expect(screen.getByRole("alert")).toHaveTextContent(/^Billing could not open\. Email /);
  });

  it.each(["stripe-error", "cohort-ended", "toString"])(
    "says nothing for a forged or other code (%s)",
    async (said) => {
      await open({ plan: "pro", said });
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it("sends a student on to Settings, Plan with the plan, the term and the code", async () => {
    m.role = "student";
    await expect(open({ plan: "pro", term: "quarter", said: "checkout-failed" })).rejects.toThrow(
      "NEXT_REDIRECT"
    );
    const to = new URL(m.redirectedTo!, "https://karmanprep.test");
    expect(to.pathname).toBe("/dashboard/student");
    expect(to.searchParams.get("folder")).toBe("plan");
    expect(to.searchParams.get("plan")).toBe("pro");
    expect(to.searchParams.get("term")).toBe("quarter");
    expect(to.searchParams.get("said")).toBe("checkout-failed");
  });

  it("sends a student on with no code when checkout did not fail", async () => {
    m.role = "student";
    await expect(open({ said: "stripe-error" })).rejects.toThrow("NEXT_REDIRECT");
    expect(new URL(m.redirectedTo!, "https://karmanprep.test").searchParams.has("said")).toBe(
      false
    );
  });

  it("sends a parent to the child's plan they pay for, not to the shop", async () => {
    m.students = 1;
    await expect(open({})).rejects.toThrow("NEXT_REDIRECT");
    expect(m.redirectedTo).toBe("/dashboard/parent?page=account");
    m.redirectedTo = null;
    // a plan they picked, and a parent with nobody connected yet, still see the plans
    await open({ plan: "pro" });
    m.students = 0;
    await open({});
    expect(m.redirectedTo).toBeNull();
  });

  it("tells a tutor why a student's plan was not sold", async () => {
    m.role = "tutor";
    await open({ said: "staff-plan" });
    expect(screen.getByRole("alert")).toHaveTextContent(/^This is a tutor or teacher account/);
  });

  it("sends a tutor whose payment page broke to the tutor plan's own page, whatever the account", async () => {
    for (const role of ["student", null, "affiliate_tutor"] as const) {
      m.role = role as typeof m.role;
      m.redirectedTo = null;
      await open({ plan: "tutor-affiliate", said: "checkout-failed" }).catch(() => {});
      expect(m.redirectedTo).toBe("/tutors/welcome?said=checkout-failed");
    }
  });
});
