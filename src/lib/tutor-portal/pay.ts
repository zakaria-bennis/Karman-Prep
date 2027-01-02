/*
 * The tutor's Pay page: each session they taught and where its pay stands, in the words a tutor needs.
 * Pure (pay.test.ts). The rules of pay itself are in src/lib/tutor-pay/rules.ts and are not changed
 * here: a Private session's pay is made by its first status, or by the student not coming, and a class's by
 * Zoom's record that it was held.
 */
import { notTaught } from "@/lib/attendance/rules";
import { computePayout } from "@/lib/payouts/compute-amount";
import { classMoney, classPayOf, type NoClassPay } from "@/lib/tutor-pay/class-rules";
import { payStateOf, workshopName, type PayRecord } from "@/lib/tutor-pay/rules";
import { STAND_WORDS, type Stand } from "./stand";

export type PayStep =
  /** Taught, and its status has not gone out, which is what makes its pay. */
  | "status"
  /** Waiting on Karman's approval. */
  | "waiting"
  /** The tutor can pay it out. */
  | "ready"
  | "held"
  /** On its way through Stripe. */
  | "sending"
  /** In the tutor's Stripe balance: the bank did not take it. */
  | "stopped"
  | "paid"
  /** No pay record: a class that is not paid, or a session that was closed before there were any. */
  | "none";

export const PAY_STEP_WORDS: Record<PayStep, string> = {
  status: "Status owed",
  waiting: "Waiting for approval",
  ready: "Ready",
  held: "On hold",
  sending: "On its way",
  stopped: "Not in your bank",
  paid: "Paid",
  none: "Not in pay yet",
};

export interface PayRow {
  id: string;
  /** The booking whose status is owed, to open it. */
  bookingId: string | null;
  who: string;
  start: string;
  hours: number;
  /** Dollars. From the pay record once there is one; before that, what the rate comes to. */
  amount: number | null;
  step: PayStep;
  /** Why it is not in pay, when that is known. */
  why?: string;
  /** The student didn't come: paid in full all the same. */
  missed: boolean;
}

/** A sessions row with a pay record. */
export interface PaidSession extends PayRecord {
  id: string;
  status: string;
  scheduled_start: string;
  duration_minutes: number | null;
  tutor_hours: number | string | null;
  payout_amount: number | string | null;
  /** The payout it went into (./payouts.ts). */
  payout_request_id?: string | null;
  recap_email_sent: boolean | null;
  /** Why the site holds it by itself (lib/tutor-pay/hold.ts). */
  pay_held_for?: string | null;
  /** The class it was, for one. */
  cohort?: { name: string } | null;
  /** The workshop it was, for one. */
  workshop?: { title: string } | null;
}

/** A session on the tutor's calendar, Private (a booking) or a class. A workshop that was held is as a class. */
export interface Taught {
  id: string;
  kind: "private" | "class";
  sessionId: string | null;
  who: string;
  start: string;
  end: string;
  minutes: number;
  status: string;
  noteSent: boolean;
  /** A class: whether it is paid (lib/tutor-pay/class-rules.ts). */
  classPay?: "pay" | NoClassPay | null;
  /** Where it stands while nobody has found it held (./stand.ts). */
  stand?: Stand | null;
}

/** For the tutor: what they can do about it, or who to ask. */
const NO_CLASS_PAY: Record<NoClassPay, string> = {
  called_off: "Called off",
  before: "Held before class pay began",
  unmarked: "Not in pay yet",
  admin: "Not in pay",
  not_ours: "Not in pay",
  school: "Ask an admin",
  no_rate: "No rate yet, ask an admin",
  unread: "Not in pay yet",
};
/** A class's pay is made by the hourly job at the latest. */
const SOON_MS = 2 * 60 * 60_000;

/** The classes of these this tutor taught: a class that has changed hands has another's in it too. */
export function taughtClasses(
  sessions: readonly {
    id: string;
    cohort_id: string;
    tutor_id: string;
    scheduled_start: string;
    scheduled_end: string;
    duration_minutes: number | null;
    status: string;
    held_at?: string | null;
  }[],
  classes: readonly { id: string; name: string; tier: string }[],
  /** The ones somebody was marked at, besides those found held. Null when it couldn't be read. */
  marked: ReadonlySet<string> | null,
  by: {
    tutorId: string;
    role: string;
    /** On a school's staff. Null when it couldn't be read. */
    school: boolean | null;
    rate: number | null;
    from: string | null;
    now: number;
  },
  /** Where the ones not found held stand. */
  stands: ReadonlyMap<string, Stand | null> = new Map()
): Taught[] {
  const of = new Map(classes.map((c) => [c.id, c]));
  return sessions
    .filter((s) => s.tutor_id === by.tutorId)
    .map((s) => {
      const c = of.get(s.cohort_id);
      const facts = { ...by, status: s.status, start: s.scheduled_start, end: s.scheduled_end };
      return {
        id: s.id,
        kind: "class",
        sessionId: s.id,
        who: c?.name ?? "Class",
        start: s.scheduled_start,
        end: s.scheduled_end,
        minutes: s.duration_minutes ?? 60,
        status: s.status,
        noteSent: false,
        stand: stands.get(s.id),
        classPay:
          c?.tier !== "small_group"
            ? "not_ours"
            : marked && by.school !== null
              ? classPayOf(
                  { ...facts, school: by.school, marked: !!s.held_at || marked.has(s.id) },
                  by.now
                )
              : "unread",
      };
    });
}

/** Why a session that is over is not in pay. A missed one is paid, once its record is made. */
function whyNone(t: Taught, now: number): string | undefined {
  if (t.status === "no_show") return undefined;
  if (notTaught(t.status)) return "Not held";
  if (t.classPay === "unmarked" && t.stand && t.stand !== "held" && t.stand !== "unknown")
    return STAND_WORDS[t.stand];
  if (t.kind === "class" && t.classPay !== "pay") return NO_CLASS_PAY[t.classPay ?? "unread"];
  if (t.kind === "class" && now - Date.parse(t.end) < SOON_MS) return "In pay within the hour";
  // sending a status, or a class found held, makes the record, so one without it is for an admin to look at
  return "No pay record, ask an admin";
}

/** Pay that waits for what Zoom shows. Until then it counts in no sum, as a class's does not. */
const heldBy = (
  r: PaidSession,
  t: Taught | undefined
): Pick<PayRow, "step" | "why" | "amount"> | undefined => {
  if (r.pay_held_for !== "attendance") return undefined;
  const amount = r.payout_amount === null ? null : Number(r.payout_amount);
  if (t?.status === "unclear") return { step: "held", why: STAND_WORDS.checking, amount };
  if (t && notTaught(t.status)) return { step: "held", why: STAND_WORDS.not_held, amount };
  return { step: "waiting", why: STAND_WORDS.waiting, amount: null };
};

const STEP = { ready: "waiting", approved: "ready", held: "held", sending: "sending" } as const;

export function payRows(
  taught: readonly Taught[],
  records: readonly PaidSession[],
  rate: number | null,
  needsApproval: boolean,
  now: number,
  /** Null when they couldn't be read. */
  payouts: readonly Pick<Payout, "id" | "state">[] | null = []
): PayRow[] {
  // "approved" is only ever a payout that reached Stripe and not the bank (payout-actions.ts); one Stripe was
  // unclear about may still arrive, so it is on its way
  const stopped = (r: PaidSession) =>
    r.payout_status === "approved" &&
    !!payouts &&
    !payouts.some((p) => p.id === r.payout_request_id && p.state === "sending");
  const out: PayRow[] = [];
  const names = new Map<string, string[]>();
  for (const t of taught)
    if (t.kind === "private" && t.sessionId)
      names.set(t.sessionId, [...(names.get(t.sessionId) ?? []), t.who]);

  const bySession = new Map(taught.map((t) => [t.sessionId, t]));
  const made = new Set<string>();
  for (const r of records) {
    const state = payStateOf(r, needsApproval);
    if (state === "none") continue;
    const missed = r.status === "no_show";
    const other = r.cohort?.name ?? (r.workshop && workshopName(r.workshop.title));
    // Pay out sends only a class, a workshop, a session whose status went out, or one the student missed (payout-actions.ts)
    if (state === "approved" && !r.recap_email_sent && !missed && !other) continue;
    made.add(r.id);
    out.push({
      id: r.id,
      bookingId: null,
      who: other ?? names.get(r.id)?.join(" and ") ?? "Private session",
      start: r.scheduled_start,
      hours:
        r.tutor_hours === null
          ? computePayout(r.duration_minutes, rate).paidHours
          : Number(r.tutor_hours),
      amount: r.payout_amount === null ? null : Number(r.payout_amount),
      step: state === "paid" ? "paid" : stopped(r) ? "stopped" : STEP[state],
      ...(state === "held" && heldBy(r, bySession.get(r.id))),
      missed,
    });
  }

  for (const t of taught) {
    if (Date.parse(t.end) > now || t.status === "cancelled") continue;
    if (t.sessionId && made.has(t.sessionId)) continue;
    const pay = computePayout(t.minutes, rate);
    const missed = t.status === "no_show";
    const step: PayStep =
      notTaught(t.status) || t.kind === "class" || t.noteSent ? "none" : "status";
    out.push({
      id: t.id,
      bookingId: step === "status" ? t.id : null,
      who: t.who,
      start: t.start,
      hours: t.kind === "class" ? classMoney(t.minutes, 0).hours : pay.paidHours,
      amount: step === "status" && rate !== null ? pay.payoutAmount : null,
      step,
      ...(step === "none" ? { why: whyNone(t, now) } : {}),
      missed,
    });
  }
  return out.sort((a, b) => b.start.localeCompare(a.start));
}

const cents = (n: number) => Math.round(n * 100) / 100;

/** Dollars at one step. */
export const payAt = (rows: readonly PayRow[], step: PayStep) =>
  cents(rows.reduce((n, r) => (r.step === step ? n + (r.amount ?? 0) : n), 0));

/** Money sent, or on its way, to the tutor's bank. */
export interface Payout {
  id: string;
  /** When it was paid; until then, when it was asked for. */
  at: string;
  amount: number;
  sessions: number;
  /** "failed": no money moved, and its sessions can be asked for again. */
  state: "paid" | "sending" | "stopped" | "failed";
}

/** What was paid in each year, the newest first, by the calendar of whoever is reading. */
export function payoutYears(all: readonly Payout[]): { year: number; amount: number }[] {
  const by = new Map<number, number>();
  for (const p of all)
    if (p.state === "paid") {
      const year = new Date(p.at).getFullYear();
      by.set(year, cents((by.get(year) ?? 0) + p.amount));
    }
  return [...by].map(([year, amount]) => ({ year, amount })).sort((a, b) => b.year - a.year);
}

export interface PayMonth {
  /** The month's name, "December". */
  name: string;
  hours: number;
  rows: PayRow[];
}

/** Newest month first, by the calendar of whoever is reading. */
export function payMonths(rows: readonly PayRow[]): PayMonth[] {
  const out: PayMonth[] = [];
  let last = "";
  for (const r of rows) {
    const d = new Date(r.start);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (key !== last)
      out.push({ name: d.toLocaleDateString("en-US", { month: "long" }), hours: 0, rows: [] });
    last = key;
    const m = out[out.length - 1];
    m.rows.push(r);
    m.hours = cents(m.hours + r.hours);
  }
  return out;
}
