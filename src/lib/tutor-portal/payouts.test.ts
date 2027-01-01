// What each payout says on Pay. "Didn't go through" only when no money moved and its sessions can be asked for again.
import { expect, it, vi } from "vitest";
import { memorySupabase } from "@/test/memory-supabase";
import { payStateOf } from "@/lib/tutor-pay/rules";

vi.mock("server-only", () => ({}));
import { payoutsOf } from "./payouts";

const request = (
  id: string,
  status: string,
  session_ids: string[],
  stripe_transfer_id: string | null = null,
  notes: string | null = null
) => ({
  id,
  status,
  session_ids,
  booking_ids: [],
  tutor_user_id: "priya",
  total_amount: 100,
  net_amount: 98,
  requested_at: "2027-01-05T18:00:00Z",
  paid_at: null,
  stripe_transfer_id,
  notes,
});
const session = (id: string, payout_status: string, payout_request_id: string | null) => ({
  id,
  payout_status,
  payout_request_id,
});
const states = async (requests: object[], sessions: object[]) =>
  Object.fromEntries(
    (await payoutsOf(
      memorySupabase({ payout_requests: requests, sessions } as never).client as never,
      "priya"
    ))!.map((p) => [p.id, p.state])
  );

it("says what the sessions under it say", async () => {
  const sessions = [
    session("s1", "requested", "unclear"), // Stripe never answered clearly
    session("s2", "approved", "no-bank"), // moved to Stripe, not on to the bank
    session("s3", "pending", null), // looked up, and nothing had moved
    session("s4", "paid", "again"), // the same, and paid by a later request
    session("s5", "requested", "half"),
    session("s6", "paid", "by-hand"), // refused by the bank, then put right
  ];
  expect(
    await states(
      [
        request("unclear", "failed", ["s1"]),
        request("no-bank", "failed", ["s2"], "tr_1"),
        request("by-hand", "failed", ["s6"], "tr_2"),
        request("free", "failed", ["s3", "s4"]),
        request("half", "failed", ["s5", "s3"]),
        request("again", "paid", ["s4"]),
        request("asked", "pending_approval", []),
        request("unknown", "failed", ["gone"]),
        request("taken-back", "cancelled", ["s3"]),
      ],
      sessions
    )
  ).toEqual({
    unclear: "sending",
    "no-bank": "stopped",
    "by-hand": "paid",
    free: "failed",
    half: "sending",
    again: "paid",
    asked: "sending",
    unknown: "sending",
  });
  // the session rows on the same page
  const pay = (s: { payout_status: string }) => ({
    ...s,
    status: "completed",
    pay_approved_at: null,
    pay_held_at: null,
  });
  for (const s of sessions.slice(0, 2)) expect(payStateOf(pay(s), false)).toBe("sending");
});

it("keeps one Stripe never answered for on its way, until the bank sends it back", async () => {
  const at = [session("s1", "approved", "r1")];
  const one = (notes: string) => states([request("r1", "failed", ["s1"], "tr_1", notes)], at);
  expect(await one("payout_unclear: timed out (transfer_id=tr_1)")).toEqual({ r1: "sending" });
  expect(await one("payout_failed: no such bank (transfer_id=tr_1)")).toEqual({ r1: "stopped" });
  expect(await one("payout failed: closed")).toEqual({ r1: "stopped" });
});
