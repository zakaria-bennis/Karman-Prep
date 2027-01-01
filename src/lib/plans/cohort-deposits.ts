/*
 * The Cohort seats that open on a day (public.cohort_deposits): held with the deposit, two weeks before the
 * first class; paid in full, a month before it (cohort-opening.ts). The table is named for the deposits it
 * began with.
 *
 * Which seats: a checkout made since those terms carries SEAT_TERMS in its metadata, and only a paid checkout
 * that carries it gets a row (or DEPOSIT_TERMS, the deposits of 2026-12-28, which open at once when paid up). A
 * seat sold before, or on a payment page opened before, has none and is open from the start, whenever it is
 * claimed. Server only.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/server";
import { readAccount } from "@/lib/auth/account-read";
import {
  DEPOSIT_TERMS,
  SEAT_TERMS,
  openingOf,
  opensOn,
  programStartDay,
  seatClassOf,
  seatStartDay,
  type DepositSeat,
  type DepositSeats,
  type SeatClass,
} from "./cohort-opening";

const TABLE = "cohort_deposits";
const COHORT_TIER = "small_group";
const db = () => createAdminClient() as unknown as SupabaseClient;

export interface DepositRow {
  checkout_session_id: string;
  program_id: string | null;
  cohort_id: string | null;
  start_day: string | null;
  paid_at: string;
  paid_in_full_at: string | null;
  /** When the seat opens; unchanged once that moment has come. */
  opens_at: string | null;
  /** Sold on SEAT_TERMS: paid in full, it opens a month before class. */
  full_month_before: boolean;
}

const seatOf = (r: DepositRow, startDay: string | null): DepositSeat => ({
  paidInFull: !!r.paid_in_full_at,
  monthWhenFull: r.full_month_before === true,
  startDay,
  opensAt: r.opens_at ?? null,
});
const soldFor = (r: DepositRow) => ({ programId: r.program_id, startDay: r.start_day });

/** The table is not on this database yet: every seat is then open, as before these terms. */
const noTable = (error: unknown) => {
  const code = (error as { code?: string } | null)?.code;
  return code === "42P01" || code === "PGRST205";
};

/** The deposit rows for these checkouts; none for a seat with other terms. Throws when they cannot be
 *  read (tried twice), so nothing is opened or ended on a guess. */
export async function depositRows(
  refs: readonly string[],
  client: SupabaseClient = db()
): Promise<DepositRow[]> {
  const sessions = refs.filter((r) => r.startsWith("cs_"));
  if (!sessions.length) return [];
  const rows = await readAccount(async () => {
    const read = await client
      .from(TABLE)
      .select(
        "checkout_session_id, program_id, cohort_id, start_day, paid_at, paid_in_full_at, opens_at, full_month_before"
      )
      .in("checkout_session_id", sessions);
    return noTable(read.error) ? { data: [], error: null } : read;
  });
  return (rows ?? []) as DepositRow[];
}

/** Keeps a paid seat's terms, before its seat or plan is written, so the seat is never open first.
 *  Safe to repeat; nothing for any other checkout. Throws when it cannot be kept, so the caller stops and
 *  Stripe sends the payment again. */
export async function keepDeposit(
  session: Pick<Stripe.Checkout.Session, "id" | "metadata">,
  paidAt = new Date()
): Promise<void> {
  const meta = session.metadata;
  if (meta?.planId !== undefined && meta.planId !== "cohort") return;
  const now = meta?.opens === SEAT_TERMS.opens;
  if (!meta || !(now || (meta.opens === DEPOSIT_TERMS.opens && meta.term === "installments")))
    return;
  const full = meta.term !== "installments";
  const startDay = programStartDay(meta.programId);
  const { error } = await db()
    .from(TABLE)
    .upsert(
      {
        checkout_session_id: session.id,
        program_id: meta.programId ?? null,
        cohort_id: meta.cohort_id ?? null,
        start_day: startDay,
        opens_at: opensOn(startDay, full)?.toISOString() ?? null,
        paid_at: paidAt.toISOString(),
        ...(full ? { paid_in_full_at: paidAt.toISOString() } : {}),
        full_month_before: now,
      },
      { onConflict: "checkout_session_id", ignoreDuplicates: true }
    );
  if (error && !noTable(error))
    throw new Error(`the seat's terms could not be kept: ${error.message}`);
}

/** The last installment is paid: the seat opens as one paid in full does. Safe to repeat. */
export async function markPaidInFull(checkoutSessionId: string): Promise<void> {
  const { error } = await db()
    .from(TABLE)
    .update({ paid_in_full_at: new Date().toISOString() })
    .eq("checkout_session_id", checkoutSessionId)
    .is("paid_in_full_at", null);
  if (error && !noTable(error))
    throw new Error(`the deposit could not be marked paid in full: ${error.message}`);
}

type One<T> = T | T[] | null;
const one = <T>(v: One<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

/** The Cohort classes the student is in now. */
async function classesOf(
  client: SupabaseClient,
  clerkId: string
): Promise<Omit<SeatClass, "firstSession">[]> {
  const me = await readAccount<{ id: string }>(() =>
    client.from("users").select("id").eq("clerk_id", clerkId).maybeSingle()
  );
  if (!me) return [];
  type Row = {
    cohort_id: string;
    joined_at: string;
    cohort: One<{ tier: string | null; sat_date: string | null }>;
  };
  const rows = await readAccount<Row[]>(() =>
    client
      .from("cohort_members")
      .select("cohort_id, joined_at, cohort:cohorts!cohort_members_cohort_id_fkey (tier, sat_date)")
      .eq("user_id", me.id)
      .is("left_at", null)
  );
  return (rows ?? []).flatMap((m) => {
    const c = one(m.cohort);
    if (c?.tier !== COHORT_TIER) return [];
    return [{ id: m.cohort_id, satDate: c.sat_date, joinedAt: m.joined_at }];
  });
}

/** A class's first session not cancelled. */
async function firstSessionOf(client: SupabaseClient, classId: string): Promise<string | null> {
  const rows = await readAccount<{ scheduled_start: string }[]>(() =>
    client
      .from("sessions")
      .select("scheduled_start")
      .eq("cohort_id", classId)
      .neq("status", "cancelled")
      .order("scheduled_start")
      .limit(1)
  );
  return rows?.[0]?.scheduled_start ?? null;
}

/** The first class day of the class a student is paying for in the app, as its seat's opening counts it. A failed read
 *  gives the day on sale rather than stop the payment. */
export async function classStartDay(
  programId: string | null,
  placed: Omit<SeatClass, "firstSession">
): Promise<string | null> {
  const firstSession = await firstSessionOf(db(), placed.id).catch((e: unknown) => {
    console.error("[plans] the class's first session could not be read", e);
    return null;
  });
  return seatStartDay({ programId, startDay: null }, { ...placed, firstSession });
}

async function seatsOf(
  client: SupabaseClient,
  clerkId: string,
  rows: readonly DepositRow[]
): Promise<DepositSeats> {
  if (!rows.length) return {};
  const classes = await classesOf(client, clerkId);
  const seats: Record<string, DepositSeat> = {};
  for (const r of rows) {
    const own = seatClassOf(
      { programId: r.program_id, cohortId: r.cohort_id, paidAt: r.paid_at },
      classes
    );
    const placed = own ? { ...own, firstSession: await firstSessionOf(client, own.id) } : null;
    seats[r.checkout_session_id] = seatOf(r, seatStartDay(soldFor(r), placed));
  }
  return seats;
}

/** The seats sold on these terms behind a student's Cohort grants, with each one's first class day (PlanDataSource). */
export async function depositSeats(
  client: SupabaseClient,
  clerkId: string,
  refs: readonly string[]
): Promise<DepositSeats> {
  return seatsOf(client, clerkId, await depositRows(refs, client));
}

/** One seat's own terms and first class day; undefined for a seat with other terms, which is open from the start.
 *  `clerkId`: its student, once an account holds it. Throws when they cannot be read. */
export async function seatTerms(
  checkoutSessionId: string,
  clerkId: string | null
): Promise<DepositSeat | undefined> {
  const [row] = await depositRows([checkoutSessionId]);
  if (!row || !clerkId) return row && seatOf(row, seatStartDay(soldFor(row), null));
  return (await seatsOf(db(), clerkId, [row]))[checkoutSessionId];
}

/** Keeps when each of a student's seats opens, in step with their class until that moment comes; from then
 *  on it never changes, so a seat that opened stays open. Safe to repeat. Throws when it cannot be kept. */
export async function keepOpenings(
  clerkId: string,
  rows: readonly DepositRow[],
  now = new Date()
): Promise<void> {
  const ahead = rows.filter(
    (r) =>
      !(r.paid_in_full_at && !r.full_month_before) &&
      !(r.opens_at && Date.parse(r.opens_at) <= now.getTime())
  );
  const client = db();
  const seats = await seatsOf(client, clerkId, ahead);
  for (const r of ahead) {
    const at = opensOn(seats[r.checkout_session_id].startDay, !!r.paid_in_full_at);
    const kept = r.opens_at ?? null;
    if ((at?.getTime() ?? null) === (kept && Date.parse(kept))) continue;
    // only over the moment read above, so two loads at once never undo each other
    const write = client
      .from(TABLE)
      .update({ opens_at: at?.toISOString() ?? null })
      .eq("checkout_session_id", r.checkout_session_id);
    const { error } = await (kept ? write.eq("opens_at", kept) : write.is("opens_at", null));
    if (error) throw new Error(`the opening could not be kept: ${error.message}`);
  }
}

/** When a reserved seat opens, before any class holds it: for the welcome page and the emails. Never
 *  throws: a failed read says nothing about the day. */
export async function seatOpening(
  checkoutSessionId: string | null,
  now = new Date()
): Promise<ReturnType<typeof openingOf>> {
  try {
    const [row] = checkoutSessionId ? await depositRows([checkoutSessionId]) : [];
    if (!row) return { open: true };
    return openingOf(seatOf(row, seatStartDay(soldFor(row), null)), now);
  } catch (e) {
    console.error("[plans] the seat's opening could not be read", e);
    return { open: false, at: null };
  }
}
