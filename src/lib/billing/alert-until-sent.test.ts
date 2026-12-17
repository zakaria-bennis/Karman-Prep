import { beforeEach, describe, expect, it, vi } from "vitest";

/** MEDIUM B: an alert that must reach the founder is claimed before it is sent, so it goes once. */
const m = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  send: vi.fn(),
  failMarkSent: false,
}));

/** webhook_events, with its unique (source, external_event_id) index and conditional updates. */
function table() {
  const where: ((r: Record<string, unknown>) => boolean)[] = [];
  let patch: Record<string, unknown> | null = null;
  let wantRows = false;
  const apply = () => {
    const hit = m.rows.filter((r) => where.every((w) => w(r)));
    const marksSent = patch?.processed === true;
    if (marksSent && m.failMarkSent) return { data: null, error: { message: "Synthetic fault" } };
    for (const r of hit) Object.assign(r, patch);
    return { data: wantRows ? hit.map((r) => ({ id: r.id })) : null, error: null };
  };
  const q = {
    insert: async (row: Record<string, unknown>) => {
      if (
        m.rows.some((r) => r.source === row.source && r.external_event_id === row.external_event_id)
      )
        return { error: { code: "23505", message: "duplicate key" } };
      m.rows.push({ id: `row${m.rows.length}`, processed_at: null, ...row });
      return { error: null };
    },
    update: (p: Record<string, unknown>) => ((patch = p), q),
    eq: (c: string, v: unknown) => (where.push((r) => r[c] === v), q),
    or: (expr: string) => {
      const stale = expr.split("processed_at.lt.")[1];
      where.push((r) => r.processed_at == null || String(r.processed_at) < stale);
      return q;
    },
    select: () => ((wantRows = true), q),
    maybeSingle: async () => {
      const hit = m.rows.filter((r) => where.every((w) => w(r)));
      return { data: hit[0] ?? null, error: null };
    },
    then: (done: (v: unknown) => unknown) => done(apply()),
  };
  return q;
}

vi.mock("@/lib/supabase/server", () => ({ createAdminClient: () => ({ from: table }) }));
vi.mock("@/lib/reserve/notify", () => ({ captured: async () => false, tellFounder: vi.fn() }));
vi.mock("@/lib/integrations/resend/client", () => ({
  FROM: "alerts@example.test",
  resend: { emails: { send: m.send } },
}));

import { alertUntilSent, emailBuyerUntilSent } from "./alerts";

const text = { subject: "Synthetic alert", lines: ["Synthetic line."] };

beforeEach(() => {
  m.rows = [];
  m.failMarkSent = false;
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
    expect(m.rows[0]).toMatchObject({ processed: true });
    // a caller that found the other one sending is not told it went
    for (const r of both)
      if (r.status === "rejected") expect(String(r.reason)).toContain("another caller");
  });

  it("365 LOW: a caller that finds another one sending fails until the send lands, so it is retried", async () => {
    m.rows.push({
      id: "row0",
      source: "billing-alert",
      external_event_id: "k1",
      processed: false,
      processed_at: new Date().toISOString(),
    });
    await expect(alertUntilSent("k1", "kind", text)).rejects.toThrow("another caller");
    expect(m.send).not.toHaveBeenCalled();
    // the other sender's email failed and released it: the retry sends it
    m.rows[0].processed_at = null;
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
    expect(m.rows[0]).toMatchObject({ processed: false, processed_at: null });
    await alertUntilSent("k1", "kind", text);
    expect(m.send).toHaveBeenCalledTimes(2);
    expect(m.rows[0]).toMatchObject({ processed: true });
  });

  it("throws when it was sent but could not be marked sent", async () => {
    m.failMarkSent = true;
    await expect(alertUntilSent("k1", "kind", text)).rejects.toThrow("not marked sent");
  });

  it("is taken over when a sender died holding it", async () => {
    m.rows.push({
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
    expect(m.send).toHaveBeenCalledWith(expect.objectContaining({ to: "buyer@example.test" }));
    expect(m.rows[0]).toMatchObject({ source: "buyer-notice", processed: true });
  });
});
