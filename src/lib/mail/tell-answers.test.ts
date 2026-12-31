// What a student hears once something they sent is decided: a scholarship claim, a score report (tell-answers.ts).
import { beforeEach, expect, it, vi } from "vitest";
import type { ClaimRow } from "@/lib/scholarship/schemas";
import { drawMail, type Mail } from "./mail";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  plan: "pro",
  claimPlan: null as string | null,
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://k.test" }));
vi.mock("@/lib/plans", () => ({
  getPlan: async () => ({ planId: t.plan }),
  getClaimPlan: async () => t.claimPlan,
}));
vi.mock("./send", () => ({ sendMail: t.send }));
vi.mock("@/lib/integrations/resend/email-queue", () => ({ enqueueFailedEmail: vi.fn() }));
import { tellReportRefused, tellScholarship } from "./tell-answers";

const claim = (more: Partial<ClaimRow>) =>
  ({
    id: "c1",
    cohort_id: "co",
    user_id: "u1",
    status: "approved",
    submitted_at: "2027-03-20T15:00:00Z",
    reviewed_at: "2027-03-21T15:00:00Z",
    review_reason: null,
    refund_amount_cents: null,
    bonus_amount_cents: null,
    ...more,
  }) as ClaimRow;
const text = (n = 0) => drawMail(t.send.mock.calls[n][1] as Mail).text;

beforeEach(() => {
  vi.clearAllMocks();
  t.plan = "pro";
  t.tables = {
    users: [{ id: "u1", clerk_id: "c_maya", email: "maya@example.com", first_name: "Maya" }],
    score_reports: [
      { id: "r1", student_clerk_id: "c_maya", kind: "before" },
      { id: "r2", student_clerk_id: "c_maya", kind: "after" },
      { id: "r4", student_clerk_id: "c_maya", kind: "after" },
      { id: "r5", student_clerk_id: "c_maya", kind: "after" },
      { id: "r3", student_clerk_id: null, reservation_id: "s1", kind: "before" },
      { id: "r6", student_clerk_id: null, reservation_id: "s2", kind: "after" },
    ],
    seat_reservations: [
      { id: "s1", clerk_user_id: null },
      { id: "s2", clerk_user_id: "c_maya" },
    ],
    mail_log: [],
  };
});

it("tells each scholarship decision once, in the portal's words", async () => {
  await tellScholarship(claim({ status: "submitted" }));
  expect(t.send).not.toHaveBeenCalled();
  await tellScholarship(claim({}));
  await tellScholarship(claim({}));
  expect(t.send).toHaveBeenCalledOnce();
  expect(text()).toContain("You won the scholarship");
  await tellScholarship(claim({ status: "rejected", review_reason: "The name does not match." }));
  expect(text(1)).toContain("The name does not match.");
  await tellScholarship(claim({ status: "paid", refund_amount_cents: 99_500 }));
  expect(text(2)).toContain("$995 refunded");
});

it("asks for a refused score report again, where it is sent", async () => {
  await tellReportRefused("r1");
  expect(text()).toContain("page=account&folder=guarantee");
  t.plan = "cohort";
  await tellReportRefused("r2");
  expect(text(1)).toContain("page=account&folder=guarantee");
  // the class is over, and its claim is still open
  Object.assign(t, { plan: "free", claimPlan: "cohort" });
  await tellReportRefused("r4");
  expect(text(2)).toContain("page=account&folder=guarantee");
  t.claimPlan = null;
  await tellReportRefused("r5");
  expect(text(3)).toContain("page=account&folder=sat");
  // sent with a seat, before there is an account
  await tellReportRefused("r3");
  expect(t.send).toHaveBeenCalledTimes(4);
  // sent with the seat her account holds
  await tellReportRefused("r6");
  expect(t.send).toHaveBeenCalledTimes(5);
  expect(t.send.mock.calls[4][0]).toBe("maya@example.com");
});
