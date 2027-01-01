import { beforeEach, describe, expect, it, vi } from "vitest";
import { drawMail } from "@/lib/mail/mail";
import { trialEnding as forParent } from "@/lib/mail/parent";
import { trialEnding as forStudent } from "@/lib/mail/student";

const m = vi.hoisted(() => ({
  taken: new Set<string>(),
  send: vi.fn(async (..._: unknown[]) => true),
  preview: vi.fn(async () => ({ amount_due: 19900 })),
}));
vi.mock("@/lib/integrations/stripe/client", () => ({
  stripe: { invoices: { createPreview: m.preview } },
}));
vi.mock("./alerts", () => ({
  claimOnce: async (key: string) => !m.taken.has(key) && !!m.taken.add(key),
  releaseClaim: async (key: string) => void m.taken.delete(key),
}));
vi.mock("@/lib/mail/send", () => ({ sendMail: m.send }));
vi.mock("@/lib/checkout/parent-pay", () => ({ parentPayer: async () => null }));
vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {
        maybeSingle: async () => ({
          data: { id: "u1", first_name: "Maya", email: "maya@example.test" },
        }),
        then: (done: (v: unknown) => unknown) =>
          done({ data: table === "subscriptions" ? [row()] : [], error: null }),
      };
      for (const step of ["select", "eq", "in", "gt", "lte"]) q[step] = () => q;
      return q;
    },
  }),
}));

import { reminderFor, sendTrialReminders, type TrialRow } from "./trial-reminder";

const NOW = new Date("2026-12-23T18:00:00Z");
const row = (over: Partial<TrialRow> = {}): TrialRow => ({
  user_id: "user_1",
  stripe_subscription_id: "sub_1",
  billing_term: "quarter",
  current_period_end: "2026-12-24T17:00:00Z",
  cancel_at_period_end: false,
  ...over,
});

describe("the free trial's reminder", () => {
  it("tells a parent who pays whose trial ends, and to cancel with the button they are given", () => {
    const { subject, text } = drawMail(
      forParent({ ...reminderFor(row(), NOW, null)!, student: "Theo" })
    );
    expect(subject).toBe("Theo's free trial ends December 24");
    expect(text).toContain("Cancel before then with the button below and you pay nothing.");
  });

  it("goes out within a day of the first payment, with the day and the amount", () => {
    const facts = reminderFor(row(), NOW, "Maya")!;
    expect(facts).toMatchObject({ first: "Maya", day: "December 24", amount: "$199" });
    const { subject, text } = drawMail(forStudent(facts));
    expect(subject).toBe("Your free trial ends December 24");
    expect(text).toContain("first payment of $199");
  });

  it("waits while the first payment is more than a day away, and stops once it has passed", () => {
    expect(reminderFor(row({ current_period_end: "2026-12-25T06:00:00Z" }), NOW, null)).toBeNull();
    expect(reminderFor(row({ current_period_end: "2026-12-23T17:00:00Z" }), NOW, null)).toBeNull();
  });

  it("says nothing to a student who already cancelled, or about a term that is not sold", () => {
    expect(reminderFor(row({ cancel_at_period_end: true }), NOW, null)).toBeNull();
    expect(reminderFor(row({ billing_term: "decade" }), NOW, null)).toBeNull();
  });
});

describe("a tutor's two free weeks", () => {
  const tutor = (over: Partial<TrialRow> = {}) =>
    row({ plan_id: "tutor-affiliate", billing_term: "month", ...over });

  it("ends with an email a week ahead: the day, $199, and the page that cancels", () => {
    const facts = reminderFor(tutor({ current_period_end: "2026-12-30T17:00:00Z" }), NOW, "Pat")!;
    expect(facts).toMatchObject({ day: "December 30", amount: "$199" });
    expect(facts.url).toMatch(/\/tutor\?page=code$/);
    expect(drawMail(forStudent(facts)).text).toContain("your tutor plan stays on");
  });

  it("is due at the first hourly run past the week, with an hour to spare for one more try", () => {
    const at = (iso: string) => reminderFor(tutor({ current_period_end: iso }), NOW, null);
    expect(at("2026-12-30T18:30:00Z")).not.toBeNull();
    expect(at("2026-12-30T20:30:00Z")).toBeNull();
  });

  it("waits until then, and says nothing once it is cancelled", () => {
    expect(
      reminderFor(tutor({ current_period_end: "2026-12-31T17:00:00Z" }), NOW, null)
    ).toBeNull();
    expect(reminderFor(tutor({ cancel_at_period_end: true }), NOW, null)).toBeNull();
    // Pro keeps its one day
    expect(reminderFor(row({ current_period_end: "2026-12-30T17:00:00Z" }), NOW, null)).toBeNull();
  });
});

describe("the hourly run", () => {
  beforeEach(() => {
    m.taken.clear();
    m.send.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("tries again the next hour when the email was not sent, and never sends one twice", async () => {
    m.send.mockRejectedValueOnce(new Error("refused"));
    expect(await sendTrialReminders(NOW)).toBe(0);
    m.send.mockResolvedValueOnce(false);
    expect(await sendTrialReminders(NOW)).toBe(0);
    expect(await sendTrialReminders(NOW)).toBe(1);
    expect(await sendTrialReminders(NOW)).toBe(0);
    expect(m.send).toHaveBeenCalledTimes(3);
    // one key for every try: the provider drops a second copy of one that did go out
    expect(m.send.mock.calls.map((c) => c[2])).toEqual(
      Array(3).fill({ once: "trial-reminder:sub_1" })
    );
  });
  it("names what will really be taken, less a promotion code", async () => {
    m.preview.mockResolvedValueOnce({ amount_due: 17910 });
    await sendTrialReminders(NOW);
    expect(drawMail(m.send.mock.calls[0]![1] as never).text).toContain("first payment of $179.10");
  });

  it("names the plan's price when Stripe does not answer", async () => {
    m.preview.mockRejectedValueOnce(new Error("down"));
    expect(await sendTrialReminders(NOW)).toBe(1);
    expect(drawMail(m.send.mock.calls[0]![1] as never).text).toContain("first payment of $199");
  });
});
