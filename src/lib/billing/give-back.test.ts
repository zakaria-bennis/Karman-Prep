import { expect, it } from "vitest";
import { MARCH_PROGRAM, PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { backTotal, giveBack, type Paid } from "./give-back";

const DEPOSIT = MARCH_PROGRAM.depositAmount * 100;
const FULL = MARCH_PROGRAM.price * 100;
const PART = MARCH_PROGRAM.installments.amount * 100;
const paid = (cents: number, refunded = 0, id = "pi_1"): Paid => ({
  id,
  what: "x",
  cents,
  refunded,
});

it.each([
  ["the deposit, before Pro opens", [paid(DEPOSIT)], false, 9500, 0],
  ["the deposit, once Pro is open", [paid(DEPOSIT)], true, 0, 9500],
  ["paid in full, before Pro opens", [paid(FULL)], false, 99500, 0],
  ["paid in full, once Pro is open", [paid(FULL)], true, 90000, 9500],
  ["Private 10", [paid(PRIVATE_PACKAGES[0].price * 100)], true, 140000, 9500],
  ["some given back before", [paid(FULL, 20000)], true, 70000, 9500],
  ["less left than is kept", [paid(FULL, 95000)], true, 0, 4500],
  ["nothing paid", [], true, 0, 0],
] as const)("%s", (_, payments, open, back, kept) => {
  const r = giveBack(payments, open);
  expect(backTotal(r.payments)).toBe(back);
  expect(r.keptCents).toBe(kept);
});

it("keeps it from the deposit, and gives a later payment back whole", () => {
  const r = giveBack([paid(DEPOSIT), paid(PART, 0, "pi_2")], true);
  expect(r.payments.map((p) => [p.id, p.back])).toEqual([
    ["pi_1", 0],
    ["pi_2", PART],
  ]);
});
