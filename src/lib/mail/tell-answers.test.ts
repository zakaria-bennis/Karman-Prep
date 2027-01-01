// What a student hears once something they sent is decided: a scholarship claim, a score report (tell-answers.ts).
import { beforeEach, expect, it, vi } from "vitest";
import type { ClaimRow } from "@/lib/scholarship/schemas";
import { drawMail, type Mail } from "./mail";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  plan: "pro",
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/school/db", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { untypedAdmin: () => memorySupabase(t.tables).client };
});
vi.mock("@/lib/reserve/notify", () => ({ appUrl: () => "https://k.test" }));
vi.mock("@/lib/plans", () => ({ getPlan: async () => ({ planId: t.plan }) }));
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
      { id: "r3", student_clerk_id: null, reservation_id: "s1", kind: "before" },
      { id: "r4", student_clerk_id: null, reservation_id: "s2", kind: "after" },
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
  expect(text()).toContain("You won The Summit Scholarship");
  await tellScholarship(claim({ status: "rejected", review_reason: "The name does not match." }));
  expect(text(1)).toContain("The name does not match.");
  expect(JSON.stringify(t.send.mock.calls[1])).toContain("your claim for The Summit Scholarship");
  await tellScholarship(claim({ status: "paid", refund_amount_cents: 99_500 }));
  expect(text(2)).toContain("$995 refunded");
});

it("asks for a refused score report again, where it is sent", async () => {
  await tellReportRefused("r1");
  expect(text()).toContain("page=account&folder=guarantee");
  t.plan = "cohort";
  await tellReportRefused("r2");
  expect(text(1)).toContain("page=account&folder=sat");
  // sent with a seat, before there is an account
  await tellReportRefused("r3");
  expect(t.send).toHaveBeenCalledTimes(2);
  // sent with the seat her account holds
  await tellReportRefused("r4");
  expect(t.send).toHaveBeenCalledTimes(3);
  expect(t.send.mock.calls[2][0]).toBe("maya@example.com");
});
