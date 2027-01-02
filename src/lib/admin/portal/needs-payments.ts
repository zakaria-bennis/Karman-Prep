import "server-only";
/*
 * Today's payments (./needs.ts): the ones that failed, the warnings that ask him to act by hand, and an
 * email to a buyer that did not go out. Which still wait on him is ./payment-alerts.ts.
 */
import { LIVE_SUBSCRIPTION_STATUSES } from "@/lib/billing/subscription-pick";
import { readAllCounted, readByIds } from "@/lib/db/read-all";
import { PRO_PLAN } from "@/lib/marketing/offer";
import { stripeDashboardUrl, stripeTestMode } from "../stripe-link";
import { adb, fullName, namesApart } from "./db";
import { must, peopleBy } from "./needs-read";
import type { Need } from "./needs-types";
import {
  payoutIn,
  stillToDo,
  studentIn,
  subscriptionsIn,
  withoutSecrets,
  type Known,
  type PaymentAlert,
} from "./payment-alerts";
import { alertKind } from "./today";

/** webhook_events source of an email to a buyer (billing/alerts.ts emailBuyerUntilSent). */
const BUYER_NOTICE = "buyer-notice";

/** An alert's subject, without its shouted front ("Cohort PAUSED: …" reads "Cohort paused: …"). */
const plainSubject = (s: string) =>
  (s || "Stripe could not take it")
    .replace(/^[A-Z ]+:\s*/, "")
    .replace(/\b[A-Z]{4,}\b/g, (w) => w.toLowerCase());
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The alert without the person's name at either end: the row is called by it already. */
const said = (subject: string, name: string | null) => {
  if (!name) return subject;
  if (subject.endsWith(`, ${name}`)) return subject.slice(0, -name.length - 2);
  return subject.startsWith(`${name} `) ? capital(subject.slice(name.length + 1)) : subject;
};

const emailIn = (lines: readonly string[]) =>
  /[^\s@:,]+@[^\s@,]+\.[a-z]+/i.exec(lines.join("\n"))?.[0] ?? null;
const unique = <T>(all: Array<T | null>) => [...new Set(all.filter((x): x is T => x !== null))];

type Sub = {
  user_id: string;
  stripe_subscription_id: string;
  status: string;
  cancel_at_period_end: boolean;
};

/** What the database says now about the plans and payouts the alerts name. */
async function knownOf(alerts: readonly PaymentAlert[]): Promise<Known> {
  const db = adb();
  const ids = unique(alerts.flatMap(subscriptionsIn));
  const students = unique(alerts.map(studentIn));
  const payouts = unique(alerts.map(payoutIn));
  const cols = "user_id, stripe_subscription_id, status, cancel_at_period_end";
  const [named, theirs, held] = await Promise.all([
    readByIds(ids, (some) =>
      must<Sub>(db.from("subscriptions").select(cols).in("stripe_subscription_id", some))
    ),
    readByIds(students, (some) =>
      must<Sub>(
        db.from("subscriptions").select(cols).eq("plan_id", PRO_PLAN.id).in("user_id", some)
      )
    ),
    readByIds(payouts, (some) =>
      must<{ payout_request_id: string }>(
        db
          .from("sessions")
          .select("payout_request_id")
          // "approved": in the tutor's Stripe balance, not yet in their bank
          .in("payout_status", ["requested", "approved"])
          .in("payout_request_id", some)
      )
    ),
  ]);
  const goes = (s: Sub) => LIVE_SUBSCRIPTION_STATUSES.has(s.status) && !s.cancel_at_period_end;
  const studentRenews = new Map<string, boolean>();
  for (const s of theirs)
    studentRenews.set(s.user_id, (studentRenews.get(s.user_id) ?? false) || goes(s));
  return {
    renews: new Map(named.map((s) => [s.stripe_subscription_id, goes(s)])),
    studentRenews,
    payoutsHeld: new Set(held.map((s) => s.payout_request_id)),
    cronSecret: !!process.env.CRON_SECRET,
  };
}

export async function payments(): Promise<Need[]> {
  const kept = await readAllCounted<{
    id: string;
    source: string;
    external_event_id: string | null;
    processed: boolean | null;
    event_type: string;
    received_at: string;
    raw_payload: { subject?: string; lines?: string[] } | null;
  }>((from, to, count) =>
    adb()
      .from("webhook_events")
      .select(
        "id, source, external_event_id, processed, event_type, received_at, raw_payload",
        count
      )
      .in("source", ["billing-alert", BUYER_NOTICE])
      .neq("event_type", "sale")
      .order("id")
      .range(from, to)
  );
  const alert = (a: (typeof kept)[number]): PaymentAlert => ({
    id: a.id,
    key: a.external_event_id ?? "",
    type: a.event_type,
    subject: a.raw_payload?.subject ?? "",
    lines: a.raw_payload?.lines ?? [],
    at: a.received_at,
  });
  const told = kept.filter((a) => a.source !== BUYER_NOTICE).map(alert);
  // a buyer's own email counts only while it has not been sent
  const unsent = kept.filter((a) => a.source === BUYER_NOTICE && !a.processed).map(alert);
  const list = [
    ...stillToDo(told, await knownOf(told)).map((a) => ({ a, unsent: false })),
    ...unsent.map((a) => ({ a, unsent: true })),
  ];
  const emails = unique(list.map(({ a }) => emailIn(a.lines)));
  const [byEmail, byClerk] = await Promise.all([
    readByIds(emails, (some) =>
      must<{ id: string; email: string } & Parameters<typeof fullName>[0]>(
        adb().from("users").select("id, email, first_name, last_name").in("email", some)
      )
    ),
    peopleBy("clerk_id", unique(list.map(({ a }) => studentIn(a)))),
  ]);
  const names = namesApart([...byEmail, ...byClerk.values()]);
  return list.map(({ a, unsent: buyer }): Need => {
    const typed = emailIn(a.lines);
    const person =
      byEmail.find((u) => u.email.toLowerCase() === typed?.toLowerCase()) ??
      byClerk.get(studentIn(a) ?? "");
    const email = typed ?? person?.email ?? null;
    const name = person ? fullName(person) : null;
    const subject = withoutSecrets(plainSubject(a.subject));
    const act = !buyer && alertKind(a.type, a.subject, a.lines) === "action";
    const stripeId = /\b(?:cus|sub|in|pi|ch|cs|acct)_[A-Za-z0-9_]{6,}/.exec(
      a.lines.join("\n")
    )?.[0];
    const detail = said(subject, name);
    return {
      kind: "payment",
      id: `payment:${a.id}`,
      title: names.get(person?.id ?? "") ?? (act ? "A payment to settle" : "A payment failed"),
      detail: buyer ? `Email not sent: ${detail}` : capital(detail),
      at: a.at,
      late: true,
      // their email and Stripe's id are the buttons beside it, and "Student user_1." is their page
      lines: a.lines
        .filter((l) => l !== email && l !== stripeId)
        .map((l) => withoutSecrets(l.replace(/ ?\bStudent (?:user|dev)_\w+\.?/, "")).trim())
        .filter((l, i, all) => l || (i > 0 && all[i - 1])),
      email,
      stripe: stripeId ? stripeDashboardUrl(stripeId, stripeTestMode()) : null,
      person: person?.id ?? null,
    };
  });
}
