import { describe, expect, it, vi } from "vitest";

/** Failed payments on Today: the founder's alerts, and an email to a buyer only while it is unsent. */
const m = vi.hoisted(() => ({
  events: [] as Record<string, unknown>[],
  held: [] as Record<string, unknown>[],
  sent: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
function table(name: string) {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  const q: Record<string, unknown> = {};
  for (const k of ["select", "order", "range", "eq"]) q[k] = () => q;
  q.neq = (c: string, v: unknown) => (where.push((r) => r[c] !== v), q);
  q.in = (c: string, vs: unknown[]) => (where.push((r) => vs.includes(r[c])), q);
  q.then = (done: (v: unknown) => unknown) =>
    done({
      data:
        name === "webhook_events"
          ? m.events.filter((r) => where.every((w) => w(r)))
          : name === "chat_messages"
            ? m.held
            : name === "tutor_applications"
              ? m.sent
              : [],
      error: null,
    });
  return q;
}
vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));

import { payments } from "./needs-payments";
import { applications, chats } from "./needs-work";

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
    const list = await payments();
    expect(list.map((n) => [n.title, n.detail])).toEqual([
      ["A payment failed", "Bank payment failed"],
      ["A payment failed", "Email not sent: Your payment will be refunded"],
    ]);
    expect(list[0]).toMatchObject({ kind: "payment", email: "someone@example.invalid" });
  });
});

describe("held chat messages on Today", () => {
  it("shows all of a message: its words, the question sent with it, and that it has a picture", async () => {
    const held = { id: "1", sender_id: "s", content: "Hi", keyword_flagged: false };
    const question = { skill: "Lines", from: "Daily 10", prompt: "2+2?", choices: ["4", "5"] };
    m.held = [
      { ...held, question, media_urls: ["https://x.invalid/1"] },
      { ...held, content: "", question: null, media_urls: ["https://x.invalid/1"] },
    ];
    const [all, picture] = (await chats()) as { said: string }[];
    for (const part of ["Hi", "Lines", "Daily 10", "2+2?", "5", "A picture came"])
      expect(all.said).toContain(part);
    expect(picture.said).toBe(""); // the page says it is only a picture
  });
});

it("claims no video on an application it has not looked into", async () => {
  m.sent = [{ id: "a1", name: "Dana West", email: "dana@example.com", submitted_at: "2026-12-02" }];
  const [need] = await applications();
  expect(need.detail).toBe("Applied to teach");
});
