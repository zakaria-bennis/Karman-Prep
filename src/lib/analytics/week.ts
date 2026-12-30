import "server-only";
// The week in numbers: Admin's Growth page and GET /api/numbers both read exactly this. Counts only, never
// a name, an email or an id. Visits come from analytics_week (migration 20261230160000); students from
// their accounts and practice; money from the same ledger as the rest of Money.
import { ONBOARDING_STEPS } from "@/app/onboarding/_steps/shared";
import {
  cancellationsIn,
  everPaid,
  ledger,
  payingCustomersAt,
  type RawSub,
} from "@/lib/admin/money/ledger";
import { loadRevenueOrNull } from "@/lib/admin/money/load";
import type { RevenueInput } from "@/lib/admin/money/metrics";
import { addDays, zonedDate, zonedMidnight } from "@/lib/admin/money/time";
import { untypedAdmin } from "@/lib/school/db";

/** The plan questions in order, then the account. */
export const FLOW = [...ONBOARDING_STEPS, "account"] as const;
/** Weeks one may look back: the visit rows are kept 13 months. */
export const WEEKS_BACK = 55;

export interface StepRow {
  step: (typeof FLOW)[number];
  reached: number;
  answered: number;
  /** Got this far, no further, and made no account. */
  stopped: number;
  /** The middle time to an answer, and the middle time on it of those who left. */
  seconds: number | null;
  leaveSeconds: number | null;
}

export interface Site {
  /** People, by how far they came. Only visitors we may count; a step nobody reached is missing. */
  path: Partial<
    Record<
      | "visited"
      | "began"
      | "finished"
      | "account"
      | "test_started"
      | "checkout_started"
      | "trial_started"
      | "paid",
      number
    >
  >;
  steps: StepRow[];
  /** Visits that opened the pricing page: how long it was looked at, and what came next. */
  pricing: {
    visits: number;
    opens: number;
    seconds: number | null;
    under10: number;
    under30: number;
    under60: number;
    longer: number;
    left: number;
    free: number;
    payment: number;
    page: number;
  };
  visits: number;
  sources: { source: string; visitors: number; accounts: number }[];
  lastPages: { path: string; visits: number }[];
  missing: { path: string; times: number }[];
  errors: { page: string; times: number }[];
  speed: { what: string; times: number; ms: number }[];
  portal: { part: string; opens: number; minutes: number }[];
  students: {
    fresh: number;
    freshDone: number;
    practiced: number;
    before: number;
    cameBack: number;
  };
}

export interface MoneyWeek {
  trialsStarted: number;
  trialsEnded: number;
  trialsPaid: number;
  customers: number;
  /** Dollars, after refunds. */
  moneyIn: number;
  canceled: number;
}

export interface Week {
  /** First and last day, US Central. */
  from: string;
  to: string;
  site: Site;
  /** Null when the money could not be read. */
  money: MoneyWeek | null;
}

/** Seven US Central days, ending today, or `back` weeks earlier. */
export function weekBounds(back: number, now: number): { from: number; to: number } {
  const at = (days: number) => {
    const d = addDays(zonedDate(now), days);
    return zonedMidnight(d.y, d.m, d.d);
  };
  return { from: at(1 - 7 * (back + 1)), to: at(1 - 7 * back) };
}

const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);

export function moneyWeek(
  input: Pick<RevenueInput, "subs" | "purchases" | "refunds">,
  from: number,
  to: number,
  now: number
): MoneyWeek {
  const inside = (t: number) => t >= from && t < Math.min(to, now);
  const trial = (s: RawSub) => time(s.trialEnd) > time(s.createdAt);
  const ended = input.subs.filter((s) => trial(s) && inside(time(s.trialEnd)));
  const came = ledger(input.subs, input.purchases, now).filter((c) => inside(c.at));
  const back = input.refunds.filter((r) => inside(time(r.issuedAt)));
  return {
    trialsStarted: input.subs.filter((s) => trial(s) && inside(time(s.createdAt))).length,
    trialsEnded: ended.length,
    trialsPaid: ended.filter(everPaid).length,
    customers: payingCustomersAt(input.subs, input.purchases, Math.min(to, now), now),
    moneyIn: Math.round(
      came.reduce((t, c) => t + c.amount, 0) - back.reduce((t, r) => t + r.amountCents / 100, 0)
    ),
    canceled: cancellationsIn(input.subs, from, Math.min(to, now)).length,
  };
}

async function site(from: number, to: number): Promise<Site> {
  const { data, error } = await untypedAdmin().rpc("analytics_week", {
    p_from: new Date(from).toISOString(),
    p_to: new Date(to).toISOString(),
    p_steps: [...FLOW],
  });
  if (error || !data)
    throw new Error(`the week could not be counted: ${error?.message ?? "no answer"}`);
  return data as Site;
}

/** The week asked for and the one before it, to compare. */
export async function loadWeeks(
  back: number,
  now = Date.now()
): Promise<{ week: Week; last: Week }> {
  const input = loadRevenueOrNull(now);
  const one = async (b: number): Promise<Week> => {
    const { from, to } = weekBounds(b, now);
    const [counted, money] = await Promise.all([site(from, to), input]);
    const day = (t: number) =>
      new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
    return {
      from: day(from),
      to: day(to - 1),
      site: counted,
      money: money && moneyWeek(money, from, to, now),
    };
  };
  const [week, last] = await Promise.all([one(back), one(back + 1)]);
  return { week, last };
}
