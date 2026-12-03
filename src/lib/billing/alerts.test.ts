import { beforeEach, describe, expect, it, vi } from "vitest";

/** The keys already in webhook_events: a second insert of one fails as Postgres' unique index does. */
const store = vi.hoisted(() => ({ keys: new Set<string>(), down: false }));
const told = vi.hoisted(() => vi.fn(async () => {}));

vi.mock("@/lib/supabase/server", () => ({
  createAdminClient: () => ({
    from: () => ({
      insert: async (row: { source: string; external_event_id: string }) => {
        if (store.down) return { error: { code: "08006", message: "connection lost" } };
        const k = `${row.source}|${row.external_event_id}`;
        if (store.keys.has(k)) return { error: { code: "23505", message: "duplicate key" } };
        store.keys.add(k);
        return { error: null };
      },
    }),
  }),
}));
vi.mock("@/lib/reserve/notify", () => ({ tellFounder: told }));

import { alertOnce } from "./alerts";

const text = { subject: "SALE: Private 20, $2,495, Pat Lee", lines: ["Call them."] };

beforeEach(() => {
  store.keys.clear();
  store.down = false;
  told.mockClear();
});

describe("an alert", () => {
  it("goes out once, when the payment page and the webhook both see the same sale", async () => {
    await alertOnce("sale:cs_1", "sale", text);
    await alertOnce("sale:cs_1", "sale", text);
    expect(told).toHaveBeenCalledTimes(1);
    expect(told).toHaveBeenCalledWith(text.subject, text.lines);
  });

  it("goes out for each different purchase", async () => {
    await alertOnce("sale:cs_1", "sale", text);
    await alertOnce("sale:cs_2", "sale", text);
    expect(told).toHaveBeenCalledTimes(2);
  });

  it("is held back, not repeated, when it cannot be recorded", async () => {
    store.down = true;
    await alertOnce("sale:cs_3", "sale", text);
    expect(told).not.toHaveBeenCalled();
  });
});
