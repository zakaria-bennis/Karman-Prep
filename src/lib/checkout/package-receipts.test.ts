// A package's receipt is shown only to whoever paid: the parent who bought it for the student, or
// the student who bought it themself.
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { packageReceipts } = await import("./package-receipts");

const grants = [
  { plan_id: "private-10", source_ref: "cs_bymom" },
  { plan_id: "private-20", source_ref: "cs_bykid" },
  { plan_id: "private-10", source_ref: "admin-note" },
];
const db = {
  from: () => {
    const q: Record<string, unknown> = {};
    for (const k of ["select", "eq", "in", "order"]) q[k] = () => q;
    q.limit = async () => ({ data: grants, error: null });
    return q;
  },
} as never;

const charge = (id: string, cents: number) => ({
  id,
  paid: true,
  created: 1_796_000_000,
  amount: cents,
  receipt_url: `https://pay.stripe.com/receipts/${id}`,
  refunded: false,
});
const sessions: Record<string, unknown> = {
  cs_bymom: {
    metadata: { userId: "user_kid", buyerId: "user_mom" },
    payment_intent: { latest_charge: charge("ch_mom", 149500) },
  },
  cs_bykid: {
    metadata: { userId: "user_kid" },
    payment_intent: { latest_charge: charge("ch_kid", 249500) },
  },
};
const retrieve = vi.fn(async (id: string) => sessions[id] as never);

describe("packageReceipts", () => {
  it("shows the parent only what the parent paid", async () => {
    const r = await packageReceipts(db, "user_kid", "user_mom", retrieve);
    expect(r.map((x) => [x.id, x.label, x.cents])).toEqual([["ch_mom", "Private 10", 149500]]);
    expect(r[0].receiptUrl).toContain("ch_mom");
  });

  it("shows the student only what the student paid", async () => {
    const r = await packageReceipts(db, "user_kid", "user_kid", retrieve);
    expect(r.map((x) => x.id)).toEqual(["ch_kid"]);
  });

  it("shows nobody else anything, and never reads a grant that is not a checkout", async () => {
    expect(await packageReceipts(db, "user_kid", "user_other", retrieve)).toEqual([]);
    expect(retrieve).not.toHaveBeenCalledWith("admin-note");
  });
});
