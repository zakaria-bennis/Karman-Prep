import "server-only";
/*
 * The free calls kept in private_calls (founder, 2026-12-30). The database itself refuses two families at one
 * time, so nothing here looks first and hopes. A family with no account moves or cancels with the secret in
 * their own link; only its fingerprint is kept. The family's request stays in marketing_leads, where the
 * CRM and Today read it, and its time there is written from here each time the call changes.
 */
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { slotWords } from "@/lib/admin/portal/slot";
import { centralDay } from "@/lib/dates/test-day";
import { keepLead } from "@/lib/marketing/keep-lead";
import { dialPhone } from "@/lib/marketing/lead-rules";
import { createAdminClient } from "@/lib/supabase/server";
import { CALL_MS, centralSlot, clash, placeIn } from "./times";

const db = () => createAdminClient() as unknown as SupabaseClient;
/** Another call is there: the database's own rule refused it, or two families pressed at one moment and it let one
 *  of them go (a deadlock). */
const TAKEN: ReadonlySet<string> = new Set(["23P01", "40P01"]);
const COLUMNS = "id, starts_at, name, email, phone, zone, plan, canceled_at, updated_at";
export const CALL_KEY = /^[A-Za-z0-9_-]{43}$/;
const hash = (key: string) => createHash("sha256").update(key).digest("hex");

export interface Call {
  id: string;
  at: number;
  name: string;
  email: string;
  phone: string;
  /** The family's own time zone. "": it could not be told, so times are said in Central, named. */
  zone: string;
  plan: string | null;
  /** How many seconds after the epoch it last changed: a calendar takes the invite with the larger one. */
  changed: number;
}
type Row = Omit<Call, "at" | "changed"> & {
  starts_at: string;
  updated_at: string;
  canceled_at: string | null;
};
const callOf = ({ starts_at, updated_at, canceled_at: _, ...r }: Row): Call => ({
  ...r,
  at: Date.parse(starts_at),
  changed: Math.floor(Date.parse(updated_at) / 1000),
});
const when = (at: number) => ({
  starts_at: new Date(at).toISOString(),
  ends_at: new Date(at + CALL_MS).toISOString(),
  updated_at: new Date().toISOString(),
});
/** The zone the browser gave, or "" when it is not one. */
export function realZone(zone: string | null | undefined): string {
  try {
    return zone && placeIn(0, zone) ? zone : "";
  } catch {
    return "";
  }
}
const failed = (what: string, e: { message: string }) => new Error(`${what}: ${e.message}`);

/** Times asked for on the form before calls had a table of their own (private_calls): they stand in
 *  marketing_leads only, and are taken all the same. Not of a family with a call in the table, which is then the
 *  truth, nor under `except`, the addresses of whoever is picking again. A time that is missing or not one is passed
 *  over. */
async function oldRequests(except: readonly string[] = [], now = new Date()): Promise<number[]> {
  const { data, error } = await db()
    .from("marketing_leads")
    .select("email, details")
    .eq("source", "private")
    // "2027-03-05 7:15 pm": the day comes first, so the words sort as the days do
    .gte("details->>slot", centralDay(now))
    .limit(1000);
  if (error) throw failed("requests", error);
  const asked = (
    (data ?? []) as { email: string; details: Record<string, unknown> | null }[]
  ).flatMap(({ email, details }) => {
    const slot = details?.slot;
    const at = typeof slot === "string" && !details?.canceled ? slotWords(slot, +now)?.at : null;
    return at && at > +now && !except.includes(email) ? [{ email, at }] : [];
  });
  if (!asked.length) return [];
  const { data: kept, error: unread } = await db()
    .from("private_calls")
    .select("email")
    .in(
      "email",
      asked.map((a) => a.email)
    )
    .limit(1000);
  if (unread) throw failed("calls", unread);
  const known = new Set(((kept ?? []) as { email: string }[]).map((k) => k.email));
  return asked.filter((a) => !known.has(a.email)).map((a) => a.at);
}

/** The starts of the calls ahead. */
export async function takenTimes(now = new Date()): Promise<number[]> {
  const { data, error } = await db()
    .from("private_calls")
    .select("starts_at")
    .is("canceled_at", null)
    .gte("starts_at", now.toISOString())
    .limit(1000);
  if (error) throw failed("calls", error);
  const calls = ((data ?? []) as { starts_at: string }[]).map((r) => Date.parse(r.starts_at));
  return [...calls, ...(await oldRequests([], now))];
}

/** The request in marketing_leads says the call's time, or that it was canceled. */
async function noteLead(c: Call, on: boolean) {
  await keepLead(db(), {
    email: c.email,
    source: "private",
    name: c.name,
    details: {
      phone: c.phone,
      ...(c.zone ? { zone: c.zone } : {}),
      ...(c.plan ? { plan: c.plan } : {}),
      ...(on ? { slot: centralSlot(c.at) } : { canceled: centralSlot(c.at) }),
    },
  }).catch((e) => console.error("[calls] the request was not kept", e));
}

/** Somebody who booked under one address had asked under others of theirs: those requests stop holding a time and
 *  showing on Today. One with another call still ahead shows that call instead. */
async function letGo(emails: readonly string[]) {
  if (!emails.length) return;
  try {
    const [{ data, error }, ahead] = await Promise.all([
      db()
        .from("marketing_leads")
        .select("email, name, details")
        .eq("source", "private")
        .in("email", [...emails]),
      callsAhead({ emails }),
    ]);
    if (error) throw failed("requests", error);
    type Lead = { email: string; name: string | null; details: Record<string, string> | null };
    for (const { email, name, details } of (data ?? []) as Lead[]) {
      const { slot, earlier: _, ...rest } = details ?? {};
      const at = typeof slot === "string" ? slotWords(slot, Date.now())?.at : null;
      if (!at || at <= Date.now()) continue;
      const other = ahead.find((c) => c.email === email);
      if (other) await noteLead(callOf(other), true);
      else
        await keepLead(db(), {
          email,
          source: "private",
          name,
          details: { ...rest, canceled: slot },
        });
    }
  } catch (e) {
    console.error("[calls] an earlier request was not let go", e);
  }
}

/** Whoever is signed in: their users.id, and the addresses they have proved are theirs (auth/proven-emails.ts). */
export interface Caller {
  userId: string;
  emails: readonly string[];
}
type Held = Row & { user_id: string | null };
/** Every call ahead under this email or this account, soonest first. Two reads: an address is never written into a
 *  filter by hand. */
async function callsAhead(who: { emails: readonly string[]; userId?: string | null }) {
  const read = async (column: string, values: readonly string[]) => {
    if (!values.length) return [];
    const { data, error } = await db()
      .from("private_calls")
      .select(`${COLUMNS}, user_id`)
      .in(column, [...values])
      .is("canceled_at", null)
      .gt("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(50);
    if (error) throw failed("call", error);
    return (data ?? []) as Held[];
  };
  const [own, sent] = await Promise.all([
    read("user_id", who.userId ? [who.userId] : []),
    read("email", who.emails),
  ]);
  return [...own, ...sent.filter((c) => !own.some((o) => o.id === c.id))];
}

/** Calls ahead that one email may hold. */
const MOST_AHEAD = 2;

/** Books it. A family holds one time: a signed-in person who has a call ahead, under their account or an email they
 *  have proved, has that one moved, and what they asked for under another address of theirs is let go. Anybody else
 *  who asks again for a call that is there ("held": the same email and phone, or an email with MOST_AHEAD of them)
 *  changes nothing: the link in that family's email moves it. "taken": another family has the time. Throws when it
 *  could not be kept. */
export async function bookCall(
  who: Pick<Call, "name" | "email" | "phone" | "zone" | "plan"> & { by: Caller | null },
  at: number
): Promise<{ call: Call; key: string; moved: boolean } | "taken" | "held"> {
  const phone = dialPhone(who.phone);
  const { by, ...rest } = who;
  const ahead = await callsAhead({ emails: [who.email], userId: by?.userId });
  const held = by && ahead.find((c) => c.user_id === by.userId || by.emails.includes(c.email));
  if (!held) {
    const theirs = ahead.filter((c) => c.email === who.email);
    if (theirs.length >= MOST_AHEAD || theirs.some((c) => c.phone === phone)) return "held";
  }
  const others = [...new Set([...(by?.emails ?? []), ...(held ? [held.email] : [])])].filter(
    (e) => e !== who.email
  );
  if ((await oldRequests([who.email, ...others])).some((t) => clash(t, at))) return "taken";
  const key = randomBytes(32).toString("base64url");
  const row = {
    ...rest,
    phone,
    zone: realZone(who.zone),
    ...(by ? { user_id: by.userId } : {}),
    key_hash: hash(key),
    ...when(at),
  };
  const table = db().from("private_calls");
  const { data: made, error: refused } = await (
    held ? table.update(row).eq("id", held.id).is("canceled_at", null) : table.insert(row)
  )
    .select(COLUMNS)
    .single();
  if (refused && TAKEN.has(refused.code)) return "taken";
  if (refused) throw failed("call", refused);
  const call = callOf(made as Row);
  await Promise.all([noteLead(call, true), letGo(others)]);
  return { call, key, moved: !!held };
}

/** The call a family's link opens, while it is still ahead. */
export async function callByKey(key: string): Promise<Call | null> {
  if (!CALL_KEY.test(key)) return null;
  const { data, error } = await db()
    .from("private_calls")
    .select(COLUMNS)
    .eq("key_hash", hash(key))
    .is("canceled_at", null)
    .gt("starts_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw failed("call", error);
  return data ? callOf(data as Row) : null;
}

/** The zone a family booked their last call in, or "". */
export async function zoneOfFamily(email: string): Promise<string> {
  const { data, error } = await db()
    .from("private_calls")
    .select("zone")
    .eq("email", email.toLowerCase())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw failed("zone", error);
  return (data as { zone: string } | null)?.zone ?? "";
}

/** The number the account gave with a payment. */
export async function phoneOf(userId: string): Promise<string | null> {
  const { data, error } = await db().from("users").select("phone").eq("id", userId).maybeSingle();
  if (error) throw failed("phone", error);
  return (data as { phone: string | null } | null)?.phone ?? null;
}

/** The next call of whoever is signed in: booked from their account, or under an email they have proved. */
export async function callOfUser(who: Caller): Promise<Call | null> {
  const [next] = (await callsAhead(who)).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  if (!next) return null;
  const { user_id: _, ...row } = next;
  return callOf(row);
}

/** Moves it (`at`) or cancels it (null). "gone": canceled already, or it has begun. */
export async function changeCall(
  /** The secret in the family's link, or the signed-in person whose call it is. */
  by: string | Caller,
  at: number | null
): Promise<Call | "taken" | "gone"> {
  if (typeof by === "string" && !CALL_KEY.test(by)) return "gone";
  const mine = typeof by === "string" ? await callByKey(by) : await callOfUser(by);
  if (!mine) return "gone";
  if (at !== null && (await oldRequests([mine.email])).some((t) => clash(t, at))) return "taken";
  const now = new Date().toISOString();
  const { data, error } = await db()
    .from("private_calls")
    .update(at === null ? { canceled_at: now, updated_at: now } : when(at))
    .eq("id", mine.id)
    .is("canceled_at", null)
    .gt("starts_at", now)
    .select(COLUMNS)
    .maybeSingle();
  if (error && TAKEN.has(error.code)) return "taken";
  if (error) throw failed("call", error);
  if (!data) return "gone";
  const call = callOf(data as Row);
  // one request a family is kept: with another call still ahead, that is the one Today goes on showing
  const other =
    at === null ? (await callsAhead({ emails: [call.email] }).catch(() => []))[0] : undefined;
  await noteLead(other ? callOf(other) : call, at !== null || !!other);
  return call;
}
