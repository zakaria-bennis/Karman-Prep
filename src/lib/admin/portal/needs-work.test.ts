import { describe, expect, it, vi } from "vitest";

/** Failed payments on Today: the founder's alerts, and an email to a buyer only while it is unsent. */
const m = vi.hoisted(() => ({ events: [] as Record<string, unknown>[] }));

vi.mock("server-only", () => ({}));
function table(name: string) {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const q: Record<string, unknown> = {};
  for (const k of ["select", "order", "limit", "gte"]) q[k] = () => q;
  q.in = (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q);
  q.then = (done: (v: unknown) => unknown) =>
    done({
      data: name === "webhook_events" ? m.events.filter((r) => where.every((w) => w(r))) : [],
      error: null,
    });
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { payments } from "./needs-work";

const event = (source: string, processed: boolean, type: string, subject: string) => ({
  id: subject,
  source,
  processed,
  event_type: type,
  received_at: "2026-12-02T10:00:00Z",
  raw_payload: { subject, lines: ["Synthetic line, someone@example.invalid"] },
});

describe("payments that need him", () => {
  it("365 LOW: lists an unsent email to a buyer, and never a sent one or a sale", async () => {
    m.events = [
      event("billing-alert", false, "bank-failed", "Bank payment FAILED"),
      event("billing-alert", true, "sale", "SALE: Pro"),
      event("buyer-notice", false, "buyer-notice", "Your payment will be refunded"),
      event("buyer-notice", true, "buyer-notice", "Sent notice"),
      event("other-source", false, "bank-failed", "Not an alert"),
    ];
    const list = await payments(Date.parse("2026-12-02T12:00:00Z"));
    expect(list.map((n) => [n.title, n.detail])).toEqual([
      ["A payment failed", "Bank payment failed"],
      ["A payment failed", "Email not sent: Your payment will be refunded"],
    ]);
    expect(list[0]).toMatchObject({ kind: "payment", email: "someone@example.invalid" });
  });
});
