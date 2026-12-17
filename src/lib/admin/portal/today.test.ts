import { describe, expect, it, vi } from "vitest";

/** Today's feed: the founder's alerts, and an email to a buyer only while it has not been sent. */
const m = vi.hoisted(() => ({ events: [] as Record<string, unknown>[] }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/money/load", () => ({ loadRevenueOrNull: async () => null }));

function table(name: string) {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const q = {
    select: () => q,
    order: () => q,
    limit: () => q,
    gte: () => q,
    lte: () => q,
    eq: () => q,
    is: () => q,
    in: (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q),
    then: (done: (v: unknown) => unknown) =>
      done({
        data: name === "webhook_events" ? m.events.filter((r) => where.every((w) => w(r))) : [],
        error: null,
      }),
  };
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { loadToday } from "./today";

const event = (source: string, processed: boolean, subject: string) => ({
  source,
  processed,
  event_type: source === "buyer-notice" ? "buyer-notice" : "cohort-package",
  received_at: "2026-12-02T10:00:00Z",
  raw_payload: { subject, lines: ["Synthetic line."] },
});

describe("Today", () => {
  it("365 LOW: lists an unsent email to a buyer, and never a sent one", async () => {
    m.events = [
      event("billing-alert", false, "Private hours paid for a Cohort student: refund"),
      event("buyer-notice", false, "Your Private hours payment will be refunded"),
      event("buyer-notice", true, "Sent notice"),
      event("other-source", false, "Not an alert"),
    ];
    const { feed } = await loadToday(Date.parse("2026-12-02T12:00:00Z"));
    const titles = feed.map((f) => f.title);
    expect(titles).toContain("Private hours paid for a Cohort student: refund");
    expect(titles).toContain(
      "Email to the buyer not sent: Your Private hours payment will be refunded"
    );
    expect(titles.join(" ")).not.toContain("Sent notice");
    expect(titles.join(" ")).not.toContain("Not an alert");
  });
});
