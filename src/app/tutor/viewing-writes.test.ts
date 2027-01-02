// An admin only viewing as a tutor changes nothing (tutor review, 2026-12-09). Each of these used
// the real sign-in, so while viewing it acted on the ADMIN's own record: the Stripe Connect actions,
// the Cal.com connect and disconnect routes, and the affiliate actions. Each is now refused while
// viewing, before Stripe, Cal or the database is touched, and still works for a tutor as themself.
// No real Stripe or Cal call is made here.
import { beforeEach, describe, expect, it, vi } from "vitest";

const VIEWING = "You're viewing as this tutor, so nothing can be changed.";
const view = vi.hoisted(() => ({ viewing: false }));
const db = vi.hoisted(() => ({ updates: [] as unknown[] }));
const stripe = vi.hoisted(() => ({
  createExpressAccount: vi.fn(async () => "acct_new"),
  createOnboardingLink: vi.fn(async () => "https://connect.stripe.test/onboard"),
  createUpdateLink: vi.fn(async () => "https://connect.stripe.test/update"),
  createLoginLink: vi.fn(async () => "https://connect.stripe.test/login"),
  fetchAccountStatus: vi.fn(),
}));
const cal = vi.hoisted(() => ({
  clear: vi.fn(async () => undefined),
  authorize: vi.fn(() => "https://cal.test/authorize"),
  exchange: vi.fn(async () => ({ access_token: "a", refresh_token: "r", expires_in: 3600 })),
  store: vi.fn(async () => undefined),
}));
const hw = vi.hoisted(() => ({
  assign: vi.fn(async () => ({ title: "Linear functions" })),
  cancel: vi.fn(async () => undefined),
  remove: vi.fn(async () => undefined),
}));
const aff = vi.hoisted(() => ({
  regenerate: vi.fn(async () => "NEW1"),
  portal: vi.fn(async () => ({ url: "https://billing.stripe.test" })),
  customer: vi.fn(async () => "cus_1"),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Map([["host", "localhost"]]) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({
  VIEWING: "You're viewing as this tutor, so nothing can be changed.",
  viewingAs: async () => view.viewing,
}));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "tutor_clerk" }) }));
vi.mock("@clerk/nextjs/server", () => ({ auth: async () => ({ userId: "tutor_clerk" }) }));
vi.mock("@/lib/integrations/stripe/connect", () => stripe);
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => {
      const chain: Record<string, unknown> = {};
      for (const k of ["select", "eq"]) chain[k] = () => chain;
      chain.maybeSingle = async () => ({
        data: {
          id: "t1",
          role: "tutor",
          email: "t@x.co",
          first_name: "Dana",
          last_name: "Reyes",
          stripe_connect_account_id: "acct_1",
          stripe_payouts_enabled: true,
        },
      });
      chain.update = (row: unknown) => {
        db.updates.push(row);
        return chain;
      };
      chain.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
      return chain;
    },
  }),
}));
// the Cal.com routes
vi.mock("@/lib/supabase/queries/admin", () => ({ fetchUserRole: async () => "tutor" }));
vi.mock("@/lib/supabase/queries/bookings", () => ({ getUserUuidByClerkId: async () => "t1" }));
vi.mock("@/lib/supabase/queries/cal-oauth", () => ({
  clearCalConnection: cal.clear,
  storeCalConnection: cal.store,
}));
vi.mock("@/lib/integrations/cal/oauth", () => ({
  getAuthorizeUrl: cal.authorize,
  exchangeCodeForTokens: cal.exchange,
  listEventTypes: vi.fn(async () => []),
  pickEventTypeByKeyword: vi.fn(() => null),
}));
vi.mock("@/lib/auth/account-read-route", () => ({
  unlessAccountUnread: (run: () => unknown) => run(),
}));
// the affiliate actions
vi.mock("@/lib/tutor-affiliate/service", () => ({ regenerateAffiliateCode: aff.regenerate }));
vi.mock("@/lib/tutor-affiliate/plan-bridge", () => ({
  tutorStripeCustomerId: aff.customer,
  planBilling: {},
  planGrants: {},
}));
vi.mock("@/lib/tutor-affiliate/store", () => ({ supabaseAffiliateStore: {} }));
vi.mock("@/lib/tutor-affiliate/homework-store", () => ({ supabaseHomeworkStore: {} }));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { billingPortal: { sessions: { create: aff.portal } } },
}));
vi.mock("@/lib/tutor-affiliate/homework", async (real) => ({
  ...(await real<typeof import("@/lib/tutor-affiliate/homework")>()),
  assignHomework: hw.assign,
  cancelHomework: hw.cancel,
  removeStudentAndCancelHomework: hw.remove,
}));

import {
  actionGetExpressDashboardLink,
  actionRefreshAccountStatus,
  actionStartOnboarding,
  actionUpdatePaymentDetails,
} from "./_portal/payment-actions";
import { GET as calStart } from "@/app/api/cal/oauth/start/route";
import { POST as calDisconnect } from "@/app/api/cal/oauth/disconnect/route";
import { GET as calCallback } from "@/app/api/cal/oauth/callback/route";
import { NextRequest } from "next/server";
import { AffiliateRefusal } from "@/lib/tutor-affiliate/types";
import {
  assignHomeworkAction,
  cancelHomeworkAction,
  openBillingPortalAction,
  regenerateCodeAction,
  removeStudentAction,
} from "./affiliate-actions";

beforeEach(() => {
  vi.clearAllMocks();
  view.viewing = false;
  db.updates = [];
});

describe("Stripe Connect (payment-actions.ts)", () => {
  it("refuses all four while viewing, before Stripe or the database", async () => {
    view.viewing = true;
    for (const action of [
      actionStartOnboarding,
      actionUpdatePaymentDetails,
      actionRefreshAccountStatus,
      actionGetExpressDashboardLink,
    ])
      await expect(action()).rejects.toThrow(VIEWING);
    for (const call of Object.values(stripe)) expect(call).not.toHaveBeenCalled();
    expect(db.updates).toHaveLength(0);
  });

  it("still opens Stripe for a tutor as themself", async () => {
    expect(await actionGetExpressDashboardLink()).toEqual({
      url: "https://connect.stripe.test/login",
    });
    expect(stripe.createLoginLink).toHaveBeenCalledWith("acct_1");
  });
});

describe("Cal.com connect and disconnect", () => {
  const calPress = () => new NextRequest("https://karmanprep.com/api/cal/oauth/start");

  it("refuses both while viewing, and disconnects nothing", async () => {
    view.viewing = true;
    const start = await calStart(calPress());
    expect(start.headers.get("location")).toBe(
      "https://karmanprep.com/tutor?page=account&cal_error=viewing"
    );
    const off = await calDisconnect();
    expect(off.status).toBe(403);
    expect(cal.clear).not.toHaveBeenCalled();
    expect(cal.authorize).not.toHaveBeenCalled();
  });

  it("goes back to Account with a reason when Cal.com isn't set up here", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    cal.authorize.mockImplementationOnce(() => {
      throw new Error("no client id");
    });
    expect((await calStart(calPress())).headers.get("location")).toBe(
      "https://karmanprep.com/tutor?page=account&cal_error=not_configured"
    );
  });

  it("still connects and disconnects for a tutor as themself", async () => {
    expect((await calStart(calPress())).headers.get("location")).toBe("https://cal.test/authorize");
    expect((await calDisconnect()).status).toBe(200);
    expect(cal.clear).toHaveBeenCalledWith("t1");
  });
});

describe("the affiliate actions", () => {
  it("say the viewing sentence and act on nothing while viewing", async () => {
    view.viewing = true;
    expect(await regenerateCodeAction()).toEqual({ ok: false, error: VIEWING });
    expect(await openBillingPortalAction()).toEqual({ ok: false, error: VIEWING });
    expect(aff.regenerate).not.toHaveBeenCalled();
    expect(aff.customer).not.toHaveBeenCalled();
    expect(aff.portal).not.toHaveBeenCalled();
  });

  it("repeat a sentence written for the tutor, and no other error's words", async () => {
    aff.regenerate.mockRejectedValueOnce(
      new AffiliateRefusal("You don't have the Tutor affiliate plan yet.")
    );
    expect(await regenerateCodeAction()).toEqual({
      ok: false,
      error: "You don't have the Tutor affiliate plan yet.",
    });
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    aff.regenerate.mockRejectedValueOnce(new Error('relation "affiliate_codes" does not exist'));
    const fixed = { ok: false, error: "That didn't go through. Try again in a minute." };
    expect(await regenerateCodeAction()).toEqual(fixed);
    // nor what the check on the input says of it
    expect(await removeStudentAction({ studentUserId: "not-an-id" })).toEqual(fixed);
    expect(logged).toHaveBeenCalledTimes(2);
  });

  it("still work for an affiliate tutor as themself", async () => {
    expect((await regenerateCodeAction()).ok).toBe(true);
    expect(aff.regenerate).toHaveBeenCalledWith(expect.anything(), { tutorClerkId: "tutor_clerk" });
    expect(await openBillingPortalAction()).toEqual({
      ok: true,
      url: "https://billing.stripe.test",
    });
  });
});

describe("the Cal.com callback", () => {
  const back = () =>
    new NextRequest("http://localhost/api/cal/oauth/callback?code=c1&state=s1", {
      headers: { cookie: "cal_oauth_state=s1" },
    });

  it("stores nothing while viewing: no code exchange, no tokens saved", async () => {
    view.viewing = true;
    const res = await calCallback(back());
    expect(res.headers.get("location")).toContain("cal_error=viewing");
    expect(cal.exchange).not.toHaveBeenCalled();
    expect(cal.store).not.toHaveBeenCalled();
  });

  it("still stores the connection for a tutor as themself", async () => {
    await calCallback(back());
    expect(cal.exchange).toHaveBeenCalledWith("c1");
    expect(cal.store).toHaveBeenCalled();
  });
});

describe("the other three affiliate actions", () => {
  const student = "11111111-1111-4111-8111-111111111111";
  const homework = "22222222-2222-4222-8222-222222222222";

  it("say the viewing sentence and act on nothing while viewing", async () => {
    view.viewing = true;
    expect(await removeStudentAction({ studentUserId: student })).toEqual({
      ok: false,
      error: VIEWING,
    });
    expect(
      await assignHomeworkAction({
        studentClerkId: "student_clerk",
        kind: "skill_practice",
        targetId: "m-linear-functions",
        dueOn: "2026-12-20",
        note: null,
      })
    ).toEqual({ ok: false, error: VIEWING });
    expect(
      await cancelHomeworkAction({ homeworkId: homework, studentClerkId: "student_clerk" })
    ).toEqual({ ok: false, error: VIEWING });
    expect(hw.remove).not.toHaveBeenCalled();
    expect(hw.assign).not.toHaveBeenCalled();
    expect(hw.cancel).not.toHaveBeenCalled();
  });
});
