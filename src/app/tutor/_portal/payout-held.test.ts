// A session canceled, moved or found not held in the seconds its pay is going out, and Stripe refuses: the pay comes
// back on hold, without its approval, and the admin is told so. The real payout and hold, on made-up people.
import { beforeEach, expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";

const h = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  refuses: (_what: unknown): boolean => false,
  transfer: vi.fn(),
  alert: vi.fn(),
  sentry: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase: mem } = await import("@/test/memory-supabase");
  return {
    createAdminClient: () => mem(h.tables, { refuses: (_a, _t, what) => h.refuses(what) }).client,
  };
});
vi.mock("@/lib/tutor-pay/setting", () => ({ payNeedsApproval: async () => true }));
vi.mock("@/lib/auth/dev-auth", () => ({ safeAuth: async () => ({ userId: "ct" }) }));
vi.mock("@/lib/tutor-portal/viewing", () => ({ viewingAs: async () => false }));
vi.mock("@/lib/integrations/stripe/connect", () => ({
  transferToConnectedAccount: h.transfer,
  createPayoutFromConnectedAccount: async () => "po",
  fetchAccountStatus: vi.fn(),
}));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "x@example.com",
  resend: { emails: { send: vi.fn() } },
}));
vi.mock("@/lib/billing/alerts", () => ({ alertOnce: h.alert }));
vi.mock("@sentry/nextjs", () => ({ captureMessage: h.sentry }));

import { holdPay, payAfter, releaseHold } from "@/lib/tutor-pay/hold";
import { payStateOf } from "@/lib/tutor-pay/rules";
import { actionPayOut } from "./payout-actions";

const db = () => memorySupabase(h.tables).client as never;
const soon = () => new Date(Date.now() + 86_400_000).toISOString();
const session = (id: string) => h.tables.sessions.find((s) => s.id === id)!;
const state = (id: string) => [
  payStateOf(session(id) as never, true),
  session(id).pay_held_for ?? null,
];
const refused = () =>
  Object.assign(new Error("balance_insufficient"), { type: "StripeInvalidRequestError" });
/** Stripe refuses, and this happens while it is asked. */
const meanwhile = (what: () => Promise<unknown>) =>
  h.transfer.mockImplementationOnce(async () => {
    await what();
    throw refused();
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.refuses = () => false;
  h.transfer.mockReset().mockResolvedValue("tr");
  const row = (id: string) => ({
    ...{ id, tutor_id: "t", cohort_id: null, workshop_id: null, status: "completed" },
    ...{ recap_email_sent: true, scheduled_start: "2027-01-05T18:00:00Z", tutor_hours: 1 },
    ...{ payout_status: "pending", payout_amount: 40, payout_request_id: null },
    ...{ pay_approved_at: "2027-01-06T18:00:00Z", pay_approved_by_user_id: "z" },
    ...{ pay_held_at: null, pay_held_for: null },
  });
  h.tables = memorySupabase({
    users: [
      {
        ...{ id: "t", clerk_id: "ct", role: "tutor", first_name: "Tam", last_name: null },
        ...{ email: "t@example.com", stripe_connect_account_id: "acct" },
        stripe_payouts_enabled: true,
      },
    ],
    sessions: [row("s1"), row("s2")],
    bookings: ["1", "2"].map((n) => ({
      ...{ id: `b${n}`, session_id: `s${n}`, cohort_id: null, plan_tier: "private" },
      ...{ recap_email_sent: true, scheduled_start: "2027-01-05T18:00:00Z" },
    })),
    ...{ payout_requests: [], school_members: [] },
  }).tables;
});

it("canceled while it goes out: on hold without its approval, and only the other is paid next", async () => {
  let first: string | null = null;
  meanwhile(async () => (first = await payAfter(db(), "b1", "canceled")));
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "transfer_failed" });
  // true at that moment: it had not gone out
  expect(first).toMatch(/is being paid out at this moment/);
  expect(first).not.toMatch(/already gone out/);
  expect(state("s1")).toEqual(["held", "canceled"]);
  expect(session("s1").pay_approved_at).toBeNull();
  expect(state("s2")).toEqual(["approved", null]);
  expect(h.alert).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/^payout-back:/),
    "pay-held",
    { subject: expect.stringMatching(/Tam came back/), lines: expect.any(Array) }
  );
  expect(h.alert.mock.calls[0][2].lines.join()).toMatch(/was canceled: its pay of \$40\.00/);

  expect(await actionPayOut("standard")).toMatchObject({ ok: true, value: { gross_amount: 40 } });
  expect(h.transfer).toHaveBeenLastCalledWith(expect.objectContaining({ amount: 40 }));
  expect(state("s1")).toEqual(["held", "canceled"]);
  expect(session("s2").payout_status).toBe("paid");
});

it("moved while it goes out: on hold, until the moved session was held", async () => {
  meanwhile(async () => {
    h.tables.bookings[0].scheduled_start = soon();
    await payAfter(db(), "b1", "moved");
  });
  await actionPayOut("standard");
  expect(state("s1")).toEqual(["held", "moved"]);
  await releaseHold(db(), "s1");
  expect(state("s1")).toEqual(["ready", null]);
});

it("found not held by the hourly look while it goes out: on hold; he decides it on Today", async () => {
  meanwhile(() => holdPay(db(), "s1", "attendance"));
  await actionPayOut("standard");
  expect(state("s1")).toEqual(["held", "attendance"]);
  expect(h.alert).not.toHaveBeenCalled();
});

it("found held after all while it still goes out: no hold is left when it comes back", async () => {
  meanwhile(async () => {
    await holdPay(db(), "s1", "attendance");
    await releaseHold(db(), "s1");
  });
  await actionPayOut("standard");
  expect(state("s1")).toEqual(["ready", null]);
});

it("Stripe takes it: it is paid, whatever was marked on it", async () => {
  h.transfer.mockImplementationOnce(async () => {
    await payAfter(db(), "b1", "canceled");
    return "tr";
  });
  expect(await actionPayOut("standard")).toMatchObject({ ok: true });
  expect(state("s1")[0]).toBe("paid");
  // and from here on it has gone
  expect(await payAfter(db(), "b1", "canceled")).toMatch(/already gone out/);
});

it("the way back fails: nothing can be paid, and put back by hand the canceled one waits", async () => {
  meanwhile(() => payAfter(db(), "b1", "canceled"));
  h.refuses = (what) => (what as { payout_status?: string })?.payout_status === "pending";
  await actionPayOut("standard");
  expect(h.alert).toHaveBeenCalledExactlyOnceWith(
    expect.stringMatching(/^payout-unclear:/),
    "payout-unclear",
    { subject: expect.any(String), lines: expect.arrayContaining([expect.stringMatching(/hold/)]) }
  );
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "no_eligible_sessions" });
  for (const s of h.tables.sessions) s.payout_status = "pending";
  expect([state("s1"), state("s2")]).toEqual([
    ["held", "canceled"],
    ["approved", null],
  ]);
});

it("only the request is not marked as over: the sessions are free, the canceled one on hold", async () => {
  meanwhile(() => payAfter(db(), "b1", "canceled"));
  h.refuses = (what) => (what as { status?: string })?.status === "cancelled";
  await actionPayOut("standard");
  expect([state("s1"), state("s2")]).toEqual([
    ["held", "canceled"],
    ["approved", null],
  ]);
});

it("canceled just before its pay was taken: nothing of it went out, so nothing is said to have come back", async () => {
  h.refuses = (what) => {
    // the request is written down, and its sessions are taken right after
    if ((what as { session_ids?: string[] })?.session_ids)
      Object.assign(session("s1"), { pay_held_at: soon(), pay_held_for: "canceled" });
    return false;
  };
  expect(await actionPayOut("standard")).toEqual({ ok: false, code: "payout_in_progress" });
  expect(h.transfer).not.toHaveBeenCalled();
  expect(h.alert).not.toHaveBeenCalled();
  expect([state("s1"), state("s2")]).toEqual([
    ["held", "canceled"],
    ["approved", null],
  ]);
});
