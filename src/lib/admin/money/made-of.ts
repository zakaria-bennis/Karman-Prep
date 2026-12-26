// What a sum of money is made of, in words: "0 new sales, 1 renewal". Beside every figure of money that came
// in, so that money with no new sale never looks like a mistake (founder, 2026-12-25).
import type { ChargeKind } from "./ledger";

export interface Parts {
  sales: number;
  renewals: number;
  installments: number;
  refunds: number;
}

const PART: Record<ChargeKind, keyof Parts> = {
  first: "sales",
  one_time: "sales",
  deposit: "sales",
  booked: "sales",
  renewal: "renewals",
  installment: "installments",
};

export function partsOf(charges: Array<{ kind: ChargeKind }>, refunds: number): Parts {
  const parts: Parts = { sales: 0, renewals: 0, installments: 0, refunds };
  for (const c of charges) parts[PART[c.kind]] += 1;
  return parts;
}

export function addParts(all: Parts[]): Parts {
  const sum = (k: keyof Parts) => all.reduce((n, p) => n + p[k], 0);
  return {
    sales: sum("sales"),
    renewals: sum("renewals"),
    installments: sum("installments"),
    refunds: sum("refunds"),
  };
}

const say = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

/** Null when nothing came in and nothing went back. New sales are always said, also when there are none. */
export function madeOf(p: Parts): string | null {
  if (p.sales + p.renewals + p.installments + p.refunds === 0) return null;
  return [
    say(p.sales, "new sale"),
    p.renewals > 0 && say(p.renewals, "renewal"),
    p.installments > 0 && say(p.installments, "installment"),
    p.refunds > 0 && say(p.refunds, "refund"),
  ]
    .filter(Boolean)
    .join(", ");
}
