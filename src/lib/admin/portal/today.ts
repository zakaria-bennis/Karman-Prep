import "server-only";
/*
 * Today: money in, sign-ups, calls booked, and the day's feed. Money comes from two places that agree:
 * the ledger rebuilt from subscriptions and purchases (src/lib/admin/money), and the sale alerts the
 * Stripe webhook records once each in webhook_events (src/lib/billing/alerts.ts), which carry the
 * alert's own words from 2026-11-30.
 */
import { installmentDates, ledger } from "@/lib/admin/money/ledger";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import { MARCH_PROGRAM } from "@/lib/marketing/offer";
import { adb, DAY, fullName, rows } from "./db";

export interface FeedItem {
  at: string;
  kind: "sale" | "refund" | "failed" | "installment" | "signup" | "lead" | "booking";
  title: string;
  detail: string;
  href: string;
}

export interface TodayData {
  /** null when the money could not be read (never shown as $0) */
  money: {
    inToday: number;
    in7: number;
    sales7: number;
    refunds30: number;
    refundsTotal30: number;
    failed30: number;
    dueNext7: { count: number; amount: number };
  } | null;
  signups: { today: number; week: number; byDay: Array<{ label: string; value: number }> };
  calls: { today: number; week: number; next: FeedItem[] };
  feed: FeedItem[];
}

type Alert = {
  source: string;
  processed: boolean | null;
  event_type: string;
  received_at: string;
  raw_payload: { subject?: string; lines?: string[] } | null;
};
type UserRow = {
  id: string;
  clerk_id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  role: string;
  created_at: string;
};

/** webhook_events source of an email to a buyer (billing/alerts.ts emailBuyerUntilSent). */
const BUYER_NOTICE = "buyer-notice";
const TZ = "America/Chicago";
const dayKey = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });

/** "SALE: Pro, monthly, $69, Ava Patel" → the dollars in it, or 0. */
export function amountIn(subject: string): number {
  const m = subject.match(/\$([\d,]+(?:\.\d+)?)/);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
}

/** What kind of feed item an alert is: a failed installment or bank payment reads as failed. */
export function alertKind(type: string, subject: string): FeedItem["kind"] {
  if (type === "sale") return "sale";
  if (type === "refund") return "refund";
  if (type === "bank-failed" || /fail|paused/i.test(subject)) return "failed";
  return "installment";
}

export async function loadToday(now = Date.now()): Promise<TodayData> {
  const db = adb();
  const since30 = new Date(now - 30 * DAY).toISOString();
  const since14 = new Date(now - 14 * DAY).toISOString();
  const today = dayKey(now);
  const [input, recorded, users, bookings, leads] = await Promise.all([
    loadRevenueOrNull(now),
    rows<Alert>(
      db
        .from("webhook_events")
        .select("source, processed, event_type, received_at, raw_payload")
        .in("source", ["billing-alert", BUYER_NOTICE])
        .gte("received_at", since30)
        .order("received_at", { ascending: false })
        .limit(200)
    ),
    rows<UserRow>(
      db
        .from("users")
        .select("id, clerk_id, first_name, last_name, email, role, created_at")
        .gte("created_at", since14)
        .order("created_at", { ascending: false })
        .limit(400)
    ),
    rows<{
      id: string;
      scheduled_start: string;
      status: string;
      plan_tier: string | null;
      student_id: string;
      cohort_id: string | null;
    }>(
      db
        .from("bookings")
        .select("id, scheduled_start, status, plan_tier, student_id, cohort_id")
        .gte("scheduled_start", new Date(now - DAY).toISOString())
        .lte("scheduled_start", new Date(now + 7 * DAY).toISOString())
        .eq("status", "scheduled")
        .is("cohort_id", null)
        .order("scheduled_start")
        .limit(50)
    ),
    rows<{ id: string; email: string; name: string | null; source: string; updated_at: string }>(
      db
        .from("marketing_leads")
        .select("id, email, name, source, updated_at")
        .gte("updated_at", since14)
        .order("updated_at", { ascending: false })
        .limit(30)
    ),
  ]);

  /* the founder's alerts, and an email to a buyer (a refund they must hear of) only while it is unsent */
  const alerts = recorded.filter((a) => a.source !== BUYER_NOTICE);
  const unsentNotices = recorded.filter((a) => a.source === BUYER_NOTICE && !a.processed);

  /* money: null when a read failed, so Today says so instead of showing $0 */
  const moneyOf = async (): Promise<TodayData["money"]> => {
    /* money in: the ledger's charges today and in the last 7 days */
    if (!input) return null;
    const charges = ledger(input.subs, input.purchases, now);
    const inToday = charges.filter((c) => dayKey(c.at) === today).reduce((t, c) => t + c.amount, 0);
    const in7 = charges.filter((c) => c.at > now - 7 * DAY).reduce((t, c) => t + c.amount, 0);
    const sales7 = charges.filter((c) => c.at > now - 7 * DAY && c.kind !== "renewal").length;
    const recentRefunds = input.refunds.filter((r) => Date.parse(r.issuedAt) > now - 30 * DAY);

    /* due in the next 7 days: renewals ending their period, and cohort installments */
    const dueSubs = (
      await rows<{
        plan_id: string | null;
        billing_term: string | null;
        current_period_end: string | null;
        status: string;
      }>(
        db
          .from("subscriptions")
          .select("plan_id, billing_term, current_period_end, status")
          .in("status", ["active", "past_due"])
          .gte("current_period_end", new Date(now).toISOString())
          .lte("current_period_end", new Date(now + 7 * DAY).toISOString())
      )
    )
      // the 12-month plan is one payment that does not renew
      .filter((s) => s.billing_term !== "year").length;
    let dueCount = dueSubs;
    let dueAmount = 0;
    for (const p of input.purchases) {
      if (p.planId !== "cohort" || p.payment !== "installments") continue;
      for (const d of installmentDates(Date.parse(p.createdAt))) {
        if (d >= now && d <= now + 7 * DAY) {
          dueCount += 1;
          dueAmount += MARCH_PROGRAM.installments.amount;
        }
      }
    }

    return {
      inToday,
      in7,
      sales7,
      refunds30: recentRefunds.length,
      refundsTotal30: recentRefunds.reduce((t, r) => t + r.amountCents / 100, 0),
      failed30: alerts.filter(
        (a) => alertKind(a.event_type, a.raw_payload?.subject ?? "") === "failed"
      ).length,
      dueNext7: { count: dueCount, amount: dueAmount },
    };
  };
  const money = await moneyOf();

  /* sign-ups by day, the last 14 */
  const byDay: Array<{ label: string; value: number }> = [];
  for (let i = 13; i >= 0; i--) {
    const t = now - i * DAY;
    const k = dayKey(t);
    byDay.push({
      label: new Date(t).toLocaleDateString("en-US", {
        timeZone: TZ,
        month: "short",
        day: "numeric",
      }),
      value: users.filter((u) => dayKey(Date.parse(u.created_at)) === k).length,
    });
  }

  const people = new Map<string, UserRow>();
  const ids = [...new Set(bookings.map((b) => b.student_id))];
  if (ids.length) {
    for (const u of await rows<UserRow>(
      db
        .from("users")
        .select("id, clerk_id, first_name, last_name, email, role, created_at")
        .in("id", ids)
    ))
      people.set(u.id, u);
  }
  const callItems: FeedItem[] = bookings
    .filter((b) => Date.parse(b.scheduled_start) >= now - 60 * 60_000)
    .map((b) => ({
      at: b.scheduled_start,
      kind: "booking",
      title: fullName(people.get(b.student_id)),
      detail: b.plan_tier ? `Private session` : "Session",
      href: `/admin/people/${b.student_id}`,
    }));

  const feed: FeedItem[] = [
    ...alerts.map((a) => {
      const subject = a.raw_payload?.subject ?? a.event_type;
      return {
        at: a.received_at,
        kind: alertKind(a.event_type, subject),
        title: subject.replace(/^[A-Z ]+:\s*/, ""),
        detail: (a.raw_payload?.lines ?? [])[0] ?? "",
        href: "/admin/money?tab=ledger",
      };
    }),
    ...unsentNotices.map((a) => ({
      at: a.received_at,
      kind: "failed" as const,
      title: `Email to the buyer not sent: ${a.raw_payload?.subject ?? "a notice"}`,
      detail: (a.raw_payload?.lines ?? [])[0] ?? "",
      href: "/admin/money?tab=ledger",
    })),
    ...users.slice(0, 40).map((u) => ({
      at: u.created_at,
      kind: "signup" as const,
      title: fullName(u),
      detail: `New ${u.role === "parent" ? "parent" : u.role === "tutor" ? "tutor" : "student"}`,
      href: `/admin/people/${u.id}`,
    })),
    ...leads.map((l) => ({
      at: l.updated_at,
      kind: "lead" as const,
      title: l.name || l.email,
      detail: leadWords(l.source),
      href: `/admin/leads`,
    })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 14);

  return {
    money,
    signups: {
      today: users.filter((u) => dayKey(Date.parse(u.created_at)) === today).length,
      week: users.filter((u) => Date.parse(u.created_at) > now - 7 * DAY).length,
      byDay,
    },
    calls: {
      today: callItems.filter((c) => dayKey(Date.parse(c.at)) === today).length,
      week: callItems.length,
      next: callItems.slice(0, 5),
    },
    feed,
  };
}

/** A lead's source in plain words. */
export function leadWords(source: string): string {
  if (source === "private") return "Asked for a call about Private";
  if (source === "school_call") return "A school asked for a call";
  if (source.startsWith("cohort-")) return "Applied for a cohort";
  if (source === "newsletter") return "Joined the newsletter";
  if (source === "coming-soon") return "Asked to hear when it opens";
  if (source.startsWith("practice-test")) return "Took a practice test";
  return "Left their email";
}
