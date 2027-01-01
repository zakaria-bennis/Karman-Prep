import { beforeEach, describe, expect, it, vi } from "vitest";

/** MEDIUM B: an alert that must reach the founder is claimed before it is sent, so it goes once. */
const m = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@/lib/supabase/server", async () => (await import("./webhook-events.fake")).eventsMock);
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "alerts@example.test",
  resend: { emails: { send: m.send } },
}));

import {
  alertGrouped,
  alertOnce,
  alertUntilSent,
  emailBuyerUntilSent,
  sendWaitingAlerts,
} from "./alerts";
import { events } from "./webhook-events.fake";

const text = { subject: "Synthetic alert", lines: ["Synthetic line."] };

beforeEach(() => {
  events.rows = [];
  events.failMarkSent = false;
  events.down = false;
  m.send.mockReset();
  m.send.mockResolvedValue({ error: null });
  vi.stubEnv("ADMIN_NOTIFICATION_EMAIL", "founder@example.test");
  vi.stubEnv("RESEND_API_KEY", "re_test_synthetic");
});

describe("an alert that must reach the founder", () => {
  it("is sent once when the payment page and the webhook send it at the same moment", async () => {
    const both = await Promise.allSettled([
      alertUntilSent("k1", "kind", text),
      alertUntilSent("k1", "kind", text),
    ]);
    expect(m.send).toHaveBeenCalledTimes(1);
    expect(events.rows[0]).toMatchObject({ processed: true });
    // a caller that found the other one sending is not told it went
    for (const r of both)
      if (r.status === "rejected") expect(String(r.reason)).toContain("another caller");
  });

  it("365 LOW: a caller that finds another one sending fails until the send lands, so it is retried", async () => {
    events.rows.push({
      id: "row0",
      source: "billing-alert",
      external_event_id: "k1",
      processed: false,
      processed_at: new Date().toISOString(),
    });
    await expect(alertUntilSent("k1", "kind", text)).rejects.toThrow("another caller");
    expect(m.send).not.toHaveBeenCalled();
    // the other sender's email failed and released it: the retry sends it
    events.rows[0].processed_at = null;
    await alertUntilSent("k1", "kind", text);
    expect(m.send).toHaveBeenCalledTimes(1);
  });

  it("is not sent again once it went", async () => {
    await alertUntilSent("k1", "kind", text);
    await alertUntilSent("k1", "kind", text);
    expect(m.send).toHaveBeenCalledTimes(1);
  });

  it("is released when the email fails, so the retry sends it", async () => {
    m.send.mockResolvedValueOnce({ error: { message: "Synthetic send failure" } });
    await expect(alertUntilSent("k1", "kind", text)).rejects.toThrow("Synthetic send failure");
    expect(events.rows[0]).toMatchObject({ processed: false, processed_at: null });
    await alertUntilSent("k1", "kind", text);
    expect(m.send).toHaveBeenCalledTimes(2);
    expect(events.rows[0]).toMatchObject({ processed: true });
  });

  it("throws when it was sent but could not be marked sent", async () => {
    events.failMarkSent = true;
    await expect(alertUntilSent("k1", "kind", text)).rejects.toThrow("not marked sent");
  });

  it("is taken over when a sender died holding it", async () => {
    events.rows.push({
      id: "row0",
      source: "billing-alert",
      external_event_id: "k1",
      processed: false,
      processed_at: new Date(Date.now() - 10 * 60_000).toISOString(),
    });
    await alertUntilSent("k1", "kind", text);
    expect(m.send).toHaveBeenCalledTimes(1);
  });

  it("to a buyer: goes to their address once, kept apart from the founder's alerts", async () => {
    await emailBuyerUntilSent("b1", "buyer@example.test", text);
    await emailBuyerUntilSent("b1", "buyer@example.test", text);
    expect(m.send).toHaveBeenCalledTimes(1);
    expect(m.send).toHaveBeenCalledWith(expect.objectContaining({ to: "buyer@example.test" }), {
      idempotencyKey: "buyer-notice:b1",
    });
    expect(events.rows[0]).toMatchObject({ source: "buyer-notice", processed: true });
  });
});

describe("a payment's alert, which never fails the payment", () => {
  const sale = { subject: "SALE: Private 20, $2,495, Pat Lee", lines: ["Call them."] };
  const refused = { error: { message: "Synthetic send failure" } };
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("goes out once, when the payment page and the webhook both see the same sale", async () => {
    await alertOnce("sale:cs_1", "sale", sale);
    await alertOnce("sale:cs_1", "sale", sale);
    expect(m.send).toHaveBeenCalledTimes(1);
    expect(m.send.mock.calls[0][0]).toMatchObject({ subject: sale.subject, text: "Call them." });
    await alertOnce("sale:cs_2", "sale", sale);
    expect(m.send).toHaveBeenCalledTimes(2);
  });

  it("is held back, not repeated, when it cannot be recorded", async () => {
    events.down = true;
    // and whoever asked is told so, to ask again
    expect(await alertOnce("sale:cs_3", "sale", sale)).toBe(false);
    expect(m.send).not.toHaveBeenCalled();
  });

  it("keeps its place on Today when its email fails, and the hourly job sends it, once", async () => {
    m.send.mockResolvedValueOnce(refused);
    expect(await alertOnce("sale:cs_1", "sale", sale)).toBe(true);
    expect(events.rows).toHaveLength(1);
    expect(events.rows[0]).toMatchObject({ processed: false, raw_payload: sale });
    expect(await sendWaitingAlerts()).toBe(1);
    expect(await sendWaitingAlerts()).toBe(0);
    expect(m.send).toHaveBeenCalledTimes(2);
    // the same email to the letter, under the same key
    expect(m.send.mock.calls[1]).toEqual(m.send.mock.calls[0]);
    expect(m.send.mock.calls[1][1]).toEqual({ idempotencyKey: "billing-alert:sale:cs_1" });
  });

  it("a grouped email that failed is sent with the group's next one", async () => {
    m.send.mockResolvedValueOnce(refused);
    await alertGrouped("report:1", "group:1", "report", sale, "quiz-report");
    await alertGrouped("report:2", "group:1", "report", sale, "quiz-report");
    await alertGrouped("report:3", "group:1", "report", sale, "quiz-report");
    expect(m.send).toHaveBeenCalledTimes(2);
  });

  it("a waiting alert more than three days old is left alone", async () => {
    m.send.mockResolvedValueOnce(refused);
    await alertOnce("sale:cs_1", "sale", sale);
    expect(await sendWaitingAlerts(new Date(Date.now() + 4 * 86_400_000))).toBe(0);
  });
});
