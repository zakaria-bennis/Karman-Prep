import "server-only";
/*
 * Private hours being bought before everybody has an account (founder, 2026-12-30). One row an order
 * (private_orders), one a student it is for (private_order_students).
 *   site   a parent picked a package and types their student's name and email as they pay
 *   link   the founder made it after a call: his hours, his discount, his students. Its page is opened by a
 *          signed link (signed-id.ts), for LINK_DAYS days, or until he turns it off
 * What is due is worked out here when the order is made and never read from a browser.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSignedId, signId } from "@/lib/checkout/signed-id";
import { livingAccount } from "@/lib/auth/living";
import { dialPhone } from "@/lib/marketing/lead-rules";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { createAdminClient } from "@/lib/supabase/server";
import { orderPrice, packFor, shares, type Off, type Pack } from "./price";

export const LINK_DAYS = 7;
const DAY = 864e5;

export interface OrderStudent {
  id: string;
  name: string;
  email: string;
  hours: number;
  user_id: string | null;
  joined_at: string | null;
  /** When somebody said yes to the student's Pro plan ending by these hours: the student as they took them, or
   *  whoever paid, when the payment page said it. Null: nobody was asked. */
  agreed_at: string | null;
}
export interface Order {
  id: string;
  made_for: "site" | "link";
  pack: Pack | null;
  family: string;
  payer_name: string;
  payer_email: string;
  payer_phone: string | null;
  payer_id: string | null;
  for_self: boolean;
  hours: number;
  list_cents: number;
  off_percent: number | null;
  off_cents: number | null;
  amount_cents: number;
  first_session: string | null;
  /** The payer's time zone, from the browser they paid in; "" until then. */
  zone: string;
  expires_at: string | null;
  canceled_at: string | null;
  stripe_customer_id: string | null;
  checkout_id: string | null;
  tap_id: string | null;
  paid_checkout: string | null;
  paid_cents: number | null;
  paid_at: string | null;
  /** Its whole payment went back. */
  refunded_at: string | null;
  created_at: string;
  students: OrderStudent[];
}
const COLUMNS =
  "*, students:private_order_students (id, name, email, hours, user_id, joined_at, agreed_at, place)";

export const orders = () => createAdminClient() as unknown as SupabaseClient;
const secret = () => process.env.CRON_SECRET;
/** A read or write that failed is thrown: an order is never guessed at. */
export function sure<T>(r: { data: T; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}
type Raw = Omit<Order, "students"> & { students: (OrderStudent & { place: number })[] | null };
const orderOf = (raw: unknown): Order => {
  const o = raw as Raw;
  return { ...o, students: [...(o.students ?? [])].sort((a, b) => a.place - b.place) };
};

/** The pack its hours count as. */
export const packOf = (o: Pick<Order, "pack" | "hours">): Pack => o.pack ?? packFor(o.hours);
export const linkPath = (o: Pick<Order, "id">) =>
  `/family/${signId("private-order", o.id, secret()) ?? ""}`;
export const joinPath = (s: Pick<OrderStudent, "id">) =>
  `/join/hours/${signId("private-hours", s.id, secret()) ?? ""}`;
export const sitePayPath = (o: Pick<Order, "id">) => `/checkout/private?o=${o.id}`;
export const payPageOf = (o: Pick<Order, "id" | "made_for">) =>
  o.made_for === "link" ? linkPath(o) : sitePayPath(o);
/** Turned off, or its days are up. An order already paid stays open, as its receipt. */
export const linkOver = (
  o: Pick<Order, "canceled_at" | "expires_at" | "paid_checkout">,
  now = Date.now()
) => !o.paid_checkout && (!!o.canceled_at || (!!o.expires_at && Date.parse(o.expires_at) <= now));

async function one(column: string, value: string): Promise<Order | null> {
  const row = sure(
    await orders().from("private_orders").select(COLUMNS).eq(column, value).maybeSingle(),
    "the order"
  );
  return row ? orderOf(row) : null;
}
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const orderById = async (id: string) => (UUID.test(id) ? one("id", id) : null);
export async function orderByLink(token: string): Promise<Order | null> {
  const id = readSignedId("private-order", token, secret());
  const o = id ? await one("id", id) : null;
  return o?.made_for === "link" ? o : null;
}
/** The student a link to waiting hours is for, with the order. */
export async function studentByLink(token: string) {
  const id = readSignedId("private-hours", token, secret());
  if (!id) return null;
  const row = sure(
    await orders().from("private_order_students").select("order_id").eq("id", id).maybeSingle(),
    "the student"
  ) as { order_id: string } | null;
  const order = row && (await one("id", row.order_id));
  const student = order?.students.find((s) => s.id === id);
  return order && student ? { order, student } : null;
}

/** Orders whose payer is this account, or one of these emails while no account holds them: only ever addresses the
 *  account has proved (auth/proven-emails.ts). An email alone (the founder's own screens) finds every order under it.
 *  Newest first. */
export async function ordersOfPayer(who: { id?: string | null; emails: readonly string[] }) {
  const read = async (column: string, values: readonly string[]) =>
    sure(
      await orders()
        .from("private_orders")
        .select(COLUMNS)
        .in(column, [...values])
        .order("created_at", { ascending: false })
        .limit(20),
      "the orders"
    ) as unknown[];
  const rows = [
    ...(who.id ? await read("payer_id", [who.id]) : []),
    ...(who.emails.length
      ? await read(
          "payer_email",
          who.emails.map((e) => e.toLowerCase())
        )
      : []),
  ].map(orderOf);
  const seen = new Set<string>();
  return rows
    .filter((o) => !who.id || !o.payer_id || o.payer_id === who.id)
    .filter((o) => !seen.has(o.id) && seen.add(o.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Orders that hold hours for this student's account. */
export async function ordersOfStudent(userId: string): Promise<Order[]> {
  const rows = sure(
    await orders()
      .from("private_order_students")
      .select("order_id")
      .eq("user_id", userId)
      .limit(20),
    "the orders"
  ) as { order_id: string }[];
  const found = await Promise.all(rows.map((r) => one("id", r.order_id)));
  return found
    .filter((o): o is Order => !!o)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** What a package costs on the site today. */
const priceNow = (pack: Pack) => {
  const { hours } = PRIVATE_PACKAGES.find((p) => p.id === pack)!;
  const price = orderPrice(hours, null)!;
  return { hours, list_cents: price.list, amount_cents: price.due };
};
/** An unpaid order from the site whose price or hours are no longer the package's. */
export function outOfDate(o: Order): boolean {
  if (o.made_for !== "site" || !o.pack || o.paid_checkout) return false;
  const now = priceNow(o.pack);
  return (
    o.hours !== now.hours || o.list_cents !== now.list_cents || o.amount_cents !== now.amount_cents
  );
}

/** A package picked on the site: the payer's own unfinished order for it at today's price, or a new one. */
export async function siteOrder(
  payer: { id: string; email: string; name: string; phone: string | null },
  pack: Pack
): Promise<Order> {
  const now = priceNow(pack);
  const open = sure(
    await orders()
      .from("private_orders")
      .select(COLUMNS)
      .eq("payer_id", payer.id)
      .eq("made_for", "site")
      .eq("pack", pack)
      .is("paid_checkout", null)
      .is("canceled_at", null)
      .match(now)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    "the order"
  );
  if (open) return orderOf(open);
  return orderOf(
    sure(
      await orders()
        .from("private_orders")
        .insert({
          made_for: "site",
          pack,
          payer_id: payer.id,
          payer_email: payer.email.toLowerCase(),
          payer_name: payer.name,
          payer_phone: payer.phone,
          ...now,
        })
        .select(COLUMNS)
        .single(),
      "the order"
    )
  );
}

export interface NewLink {
  payer: { name: string; email: string; phone: string | null };
  students: { name: string; email: string }[];
  hours: number;
  off: Off;
  /** A moment, or null: he sets the first session later. */
  firstSession: number | null;
}
/** Null: the discount leaves nothing to pay. */
export async function makeLink(n: NewLink, now = Date.now()): Promise<Order | null> {
  const price = orderPrice(n.hours, n.off);
  if (!price) return null;
  const email = n.payer.email.toLowerCase();
  const account = await livingAccount(email);
  const made = sure(
    await orders()
      .from("private_orders")
      .insert({
        made_for: "link",
        payer_id: account?.role === "parent" ? account.id : null,
        payer_name: n.payer.name,
        payer_email: email,
        payer_phone: n.payer.phone ? dialPhone(n.payer.phone) : null,
        family: n.payer.name.trim().split(/\s+/).slice(1).at(-1) ?? "",
        hours: n.hours,
        list_cents: price.list,
        amount_cents: price.due,
        ...(n.off && "percent" in n.off ? { off_percent: n.off.percent } : {}),
        ...(n.off && "cents" in n.off ? { off_cents: n.off.cents } : {}),
        first_session: n.firstSession ? new Date(n.firstSession).toISOString() : null,
        expires_at: new Date(now + LINK_DAYS * DAY).toISOString(),
      })
      .select("id")
      .single(),
    "the link"
  ) as { id: string };
  try {
    await saveStudents(made.id, n.students, n.hours);
  } catch (e) {
    await orders().from("private_orders").delete().eq("id", made.id);
    throw e;
  }
  return one("id", made.id);
}

/** Who an unpaid order is for: replaced whole, the check that nobody has paid and the write in one step. The hours
 *  are shared evenly. False when somebody has paid it. `forSelf`: they are the payer's own. */
export async function saveStudents(
  orderId: string,
  students: { name: string; email: string; userId?: string }[],
  hours: number,
  forSelf: boolean | null = null
): Promise<boolean> {
  const each = shares(hours, students.length);
  return sure(
    await orders().rpc("save_private_order_students", {
      p_order: orderId,
      p_students: students.map((s, place) => ({
        name: s.name,
        email: s.email,
        hours: each[place],
        user_id: s.userId ?? null,
      })),
      p_for_self: forSelf,
    }),
    "the students"
  ) as boolean;
}

/** Changes an order nobody has paid. False when somebody has. */
export async function changeUnpaid(id: string, patch: Record<string, unknown>): Promise<boolean> {
  const rows = sure(
    await orders()
      .from("private_orders")
      .update(patch)
      .eq("id", id)
      .is("paid_checkout", null)
      .select("id"),
    "the order"
  ) as unknown[];
  return rows.length > 0;
}
