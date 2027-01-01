/*
 * Which of the payment alerts Karman records (lib/billing/alerts.ts) still need the founder, and what of
 * their words is safe to show. Pure; read by ./needs-payments.ts.
 */
import { alertKind } from "./today";

export interface PaymentAlert {
  id: string;
  /** The alert's own key: "installment-pause:in_1:2". */
  key: string;
  type: string;
  subject: string;
  lines: string[];
  at: string;
}

/** What the database says now about the things the alerts name. */
export interface Known {
  /** Whether each of these subscriptions still renews. One that is not here is not known. */
  renews: ReadonlyMap<string, boolean>;
  /** Whether each of these students (by sign-in id) still pays for a Pro that renews. */
  studentRenews: ReadonlyMap<string, boolean>;
  /** Payout requests whose sessions are not settled yet. */
  payoutsHeld: ReadonlySet<string>;
  /** The setting the "setup" alert asks for is there now. */
  cronSecret: boolean;
}

export const subscriptionsIn = (a: PaymentAlert): string[] => [
  ...new Set(a.lines.join("\n").match(/\bsub_[A-Za-z0-9_]{4,}/g) ?? []),
];
/** "Checkout cs_1. Student user_2.": the student's sign-in id. */
export const studentIn = (a: PaymentAlert): string | null =>
  /\bStudent ((?:user|dev)_\w+)/.exec(a.lines.join("\n"))?.[1] ?? null;
export const payoutIn = (a: PaymentAlert): string | null =>
  a.type === "payout-unclear" || a.type === "payout-failed" ? (a.key.split(":")[1] ?? null) : null;

/** Alerts whose job is to end a student's Pro: done once none renews. */
const ENDS_PRO = new Set(["end-plan-failed", "plan-end-retry", "package-no-access"]);

/** The thing an alert is about, when a later alert about the same thing answers it. */
function about(a: PaymentAlert): string | null {
  const [front, id] = a.key.split(":");
  if (/^installment-/.test(front)) return `invoice:${id}`;
  if (/^renewal-/.test(front)) return `invoice:${id}`;
  // "installments-kept:installments-ended:sub_1:99"
  if (/^installments-/.test(front)) return `plan:${/sub_[A-Za-z0-9_]+/.exec(a.key)?.[0] ?? id}`;
  // "payout-unclear:<request>", then the bank sent it back: "payout-failed:<request>"
  if (/^payout-(unclear|failed)$/.test(front)) return `payout:${id}`;
  if (front === "dispute") return `dispute:${id}`;
  // told again each day while it lasts
  if (front === "trial-setting") return "setting";
  if (front === "pro-until-cohort" || front === "cohort-check-blocked") return `${front}:${id}`;
  return null;
}

function doneSince(a: PaymentAlert, known: Known): boolean {
  if (a.type === "second-pro" || a.type === "package-plan-left") {
    const going = subscriptionsIn(a).filter((id) => known.renews.get(id) !== false);
    return going.length < (a.type === "second-pro" ? 2 : 1);
  }
  // the plan it was for has ended, so there is nothing left to pay
  if (a.type === "renewal-failed")
    return subscriptionsIn(a).some((id) => known.renews.get(id) === false);
  if (ENDS_PRO.has(a.type)) {
    const student = studentIn(a);
    return !!student && known.studentRenews.get(student) === false;
  }
  const payout = payoutIn(a);
  if (payout !== null) return !known.payoutsHeld.has(payout);
  return a.type === "setup" && known.cronSecret;
}

/** The alerts that still ask him for something: failed payments, and the ones to act on by hand. An
 *  alert a later one answers (the installment was paid, the dispute was settled), or that the database
 *  says is dealt with, is left out. */
export function stillToDo(alerts: readonly PaymentAlert[], known: Known): PaymentAlert[] {
  const newest = new Map<string, string>();
  for (const a of alerts) {
    const k = about(a);
    if (k && a.at > (newest.get(k) ?? "")) newest.set(k, a.at);
  }
  return alerts.filter((a) => {
    const kind = alertKind(a.type, a.subject, a.lines);
    if (kind !== "failed" && kind !== "action") return false;
    const k = about(a);
    return !(k && a.at < (newest.get(k) ?? "")) && !doneSince(a, known);
  });
}

/** An alert's line without anything that must not be on a screen: a card's digits, a key, a token. The
 *  alerts carry other services' own error words, which can hold them. */
export const withoutSecrets = (line: string): string =>
  line
    .replace(/\b(?:sk|rk|pk)_(?:live|test)_\w+|\bwhsec_\w+|\bBearer\s+\S+/gi, "[hidden]")
    .replace(/_secret_\w+/g, "_[hidden]")
    .replace(/ ?\(idempotency key [^)]*\)/gi, "")
    // one of Karman's own ids can be nearly all digits: it is kept, so he can look it up
    .replace(/\b(?:[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}|\d(?:[ -]?\d){12,18})\b/gi, (m) =>
      m.length === 36 ? m : "[hidden]"
    );
