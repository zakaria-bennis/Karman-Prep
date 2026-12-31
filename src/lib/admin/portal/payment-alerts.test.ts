import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { stillToDo, withoutSecrets, type Known, type PaymentAlert } from "./payment-alerts";
import { alertKind } from "./today";

const known = (k: Partial<Known> = {}): Known => ({
  renews: new Map(),
  studentRenews: new Map(),
  payoutsHeld: new Set(),
  cronSecret: true,
  ...k,
});
const alert = (key: string, type: string, at: string, more: Partial<PaymentAlert> = {}) => ({
  id: key,
  key,
  type,
  subject: "",
  lines: [],
  at: `2026-12-${at}T10:00:00Z`,
  ...more,
});
const left = (list: PaymentAlert[], k?: Partial<Known>) =>
  stillToDo(list, known(k)).map((a) => a.key);

describe("payment warnings on Today", () => {
  it("lists the ones he settles by hand, and a kind nobody has named yet", () => {
    const types = [
      "not-running",
      "cohort-package",
      "hours-no-user",
      "installments-ended",
      "brand-new",
    ];
    expect(left(types.map((t) => alert(`${t}:1`, t, "20")))).toHaveLength(types.length);
  });

  it("leaves out sales, plain refunds and things only told to him", () => {
    expect(
      left([
        alert("sale:1", "sale", "20"),
        alert("refund:1", "refund", "20"),
        alert("cal-late-cancel:1", "late-cancel", "20"),
        alert("clerk-deleted:1", "account-deleted", "20", { lines: ["They had no plan."] }),
      ])
    ).toEqual([]);
    expect(
      alertKind("refund", "", ["These sessions are still booked. Nothing was canceled."])
    ).toBe("action");
    expect(alertKind("account-deleted", "", ["Still open, for you to decide: cohort."])).toBe(
      "action"
    );
  });

  it("leaves out a failed installment once it is paid, and shows only its newest try", () => {
    const fail = { subject: "Cohort installment failed, $225, Ann" };
    const first = alert("installment-wait:in_1:1", "installment", "20", fail);
    const second = alert("installment-pause:in_1:2", "installment", "22", fail);
    const paid = alert("installment-paid:in_1", "installment", "24", { subject: "paid" });
    expect(left([first, second])).toEqual([second.key]);
    expect(left([first, second, paid])).toEqual([]);
    expect(left([{ ...second, key: "installment-pause:in_2:2" }, paid])).toHaveLength(1);
  });

  it("leaves out a cancel the family undid, and a dispute that was settled", () => {
    expect(
      left([
        alert("installments-ended:sub_abcd:9", "installments-ended", "20"),
        alert("installments-kept:installments-ended:sub_abcd:9", "installments-kept", "21"),
        alert("dispute:dp_1:held", "dispute", "20", { subject: "Payment DISPUTED: $69" }),
        alert("dispute:dp_1:over", "dispute", "28", { subject: "Dispute settled: $69" }),
      ])
    ).toEqual([]);
  });

  it("two Pro plans stay until one no longer renews; an unknown one is not taken as ended", () => {
    const two = alert("second-pro:x", "second-pro", "20", {
      lines: ["Subscriptions: sub_aaaa, sub_bbbb."],
    });
    expect(left([two])).toHaveLength(1);
    const renews = (second: boolean) =>
      new Map([
        ["sub_aaaa", true],
        ["sub_bbbb", second],
      ]);
    expect(left([two], { renews: renews(true) })).toHaveLength(1);
    expect(left([two], { renews: renews(false) })).toEqual([]);
  });

  it("a Pro that did not end, an unclear payout and a missing setting leave once they are put right", () => {
    const pro = alert("end-plan-failed:cs_1", "end-plan-failed", "20", {
      lines: ["Checkout cs_1. Student user_9."],
    });
    const payout = alert("payout-unclear:req-1", "payout-unclear", "20");
    const setting = alert("trial-setting:2026-12-20", "setup", "20");
    expect(
      left([pro, payout, setting], { payoutsHeld: new Set(["req-1"]), cronSecret: false })
    ).toHaveLength(3);
    expect(left([pro, payout, setting], { studentRenews: new Map([["user_9", false]]) })).toEqual(
      []
    );
  });

  it("a payout that was unclear and then came back from the bank is one line, the newer", () => {
    const unclear = alert("payout-unclear:req-3", "payout-unclear", "20");
    const back = alert("payout-failed:req-3", "payout-failed", "22");
    expect(left([unclear, back], { payoutsHeld: new Set(["req-3"]) })).toEqual(
      left([back], { payoutsHeld: new Set(["req-3"]) })
    );
  });

  it("a payout that didn't reach the bank stays until its sessions are settled", () => {
    const payout = alert("payout-failed:req-2", "payout-failed", "20");
    expect(left([payout], { payoutsHeld: new Set(["req-2"]) })).toHaveLength(1);
    expect(left([payout])).toEqual([]);
  });

  it("shows no card number, key or token from another service's words", () => {
    const line = withoutSecrets(
      "Card 4242 4242 4242 4242, sk_test_abc123, pi_1_secret_xyz, Bearer abc.def, $2,495 on 2027-03-14 (idempotency key payout-1)."
    );
    expect(line).toBe("Card [hidden], [hidden], pi_1_[hidden], [hidden] $2,495 on 2027-03-14.");
    // a request's own id stays whole, though it can be nearly all digits
    const id = "12345678-1234-4234-8234-567812345678";
    expect(withoutSecrets(`Then mark request ${id} paid.`)).toBe(`Then mark request ${id} paid.`);
  });
});
