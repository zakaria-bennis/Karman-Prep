// What Reserve says before its form (already.ts), and a student's seat sent to their parent (to-parent.ts).
import { beforeEach, expect, it, vi } from "vitest";
import { drawMail, type Mail } from "@/lib/mail/mail";
import { RESERVE } from "@/lib/marketing/reserve-copy";
import { openPrograms } from "./programs";

const t = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  made: "free",
  holds: false,
  send: vi.fn(async (..._: unknown[]) => true),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", async () => {
  const { memorySupabase } = await import("@/test/memory-supabase");
  return { createAdminClient: () => memorySupabase(t.tables).client };
});
vi.mock("./checkout-made", () => ({ checkoutMade: async () => t.made }));
vi.mock("./notify", () => ({ appUrl: () => "https://k.test" }));
vi.mock("@/lib/checkout/cohort-now", () => ({ holdsCohort: async () => t.holds }));
vi.mock("@/lib/mail/send", () => ({ sendMail: t.send }));

import { parentPaying, seatAlready } from "./already";
import { sendSeatToParent } from "./to-parent";

const seat = () => t.tables.seat_reservations![0]!;
beforeEach(() => {
  vi.clearAllMocks();
  t.made = "free";
  t.holds = false;
  t.tables = {
    seat_reservations: [
      {
        id: "r1",
        status: "started",
        filled_by: "student",
        details: { buyer: "c_maya" },
        student_first_name: "Maya",
        parent_email: "dana@example.com",
        parent_token: "secret",
        payment_option: "installments",
        program_id: openPrograms(new Date())[0]?.id ?? null,
        stripe_checkout_session_id: "cs_1",
        created_at: "2026-12-30T00:00:00Z",
      },
    ],
  };
});

it("lets a student with an unpaid seat, or none, reserve", async () => {
  expect(await seatAlready("c_maya")).toBeNull();
  expect(await seatAlready("c_other")).toBeNull();
  expect(await parentPaying("c_maya")).toBeNull();
});

it("tells a bank payment on its way apart from a seat they hold", async () => {
  t.holds = true;
  expect(await seatAlready("c_maya")).toBe(RESERVE.have);
  t.made = "made";
  expect(await seatAlready("c_maya")).toBe(RESERVE.paying);
  expect(await parentPaying("c_maya")).toContain("the money for Maya's seat");
  // Stripe could not say: nothing is claimed, and the payment step asks again
  t.made = "unknown";
  t.holds = false;
  expect(await seatAlready("c_maya")).toBeNull();
});

it("emails the parent the payment, with the parent's own link", async () => {
  expect(await sendSeatToParent("r1", "c_maya")).toBe(true);
  const [to, mail] = t.send.mock.calls[0] as [string, Mail];
  expect(to).toBe("dana@example.com");
  const { text } = drawMail(mail);
  expect(text).toContain("https://k.test/reserve/pay?id=r1&p=secret");
  expect(text).toContain("3 payments of $300");
});

it("sends nothing for someone else's seat, a parent's own, or one already paid", async () => {
  expect(await sendSeatToParent("r1", "c_other")).toBe(false);
  seat().filled_by = "parent";
  expect(await sendSeatToParent("r1", "c_maya")).toBe(false);
  Object.assign(seat(), { filled_by: "student", status: "paid" });
  expect(await sendSeatToParent("r1", "c_maya")).toBe(false);
  expect(t.send).not.toHaveBeenCalled();
});
