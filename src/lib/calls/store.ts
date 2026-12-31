import "server-only";
/*
 * The free calls kept in private_calls (founder, 2026-12-30). The database itself refuses two families at one
 * time, so nothing here looks first and hopes. A family with no account moves or cancels with the secret in
 * their own link; only its fingerprint is kept. The family's request stays in marketing_leads, where the
 * CRM and Today read it, and its time there is written from here each time the call changes.
 */
import { createHash, randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { keepLead } from "@/lib/marketing/keep-lead";
import { dialPhone } from "@/lib/marketing/lead-rules";
import { createAdminClient } from "@/lib/supabase/server";
import { CALL_MS, centralSlot, placeIn } from "./times";

const db = () => createAdminClient() as unknown as SupabaseClient;
const TAKEN = "23P01";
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

/** The starts of the calls ahead. */
export async function takenTimes(now = new Date()): Promise<number[]> {
  const { data, error } = await db()
    .from("private_calls")
    .select("starts_at")
    .is("canceled_at", null)
    .gte("starts_at", now.toISOString())
    .limit(1000);
  if (error) throw failed("calls", error);
  return ((data ?? []) as { starts_at: string }[]).map((r) => Date.parse(r.starts_at));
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

/** Books it. Somebody who already has a call ahead (the same account, or the same email and phone) has that
 *  one moved: a family holds one time. "taken": another family has it. Throws when it could not be kept. */
export async function bookCall(
  who: Pick<Call, "name" | "email" | "phone" | "zone" | "plan"> & { userId: string | null },
  at: number
): Promise<{ call: Call; key: string; moved: boolean } | "taken"> {
  const phone = dialPhone(who.phone);
  const { data, error } = await db()
    .from("private_calls")
    .select("id, email, phone, user_id")
    .is("canceled_at", null)
    .gt("starts_at", new Date().toISOString())
    .or(
      `email.eq."${who.email.replace(/["\\]/g, "\\$&")}"${who.userId ? `,user_id.eq.${who.userId}` : ""}`
    );
  if (error) throw failed("call", error);
  const held = (
    (data ?? []) as { id: string; email: string; phone: string; user_id: string }[]
  ).find(
    (c) => (who.userId && c.user_id === who.userId) || (c.email === who.email && c.phone === phone)
  );
  const key = randomBytes(32).toString("base64url");
  const { userId, ...rest } = who;
  const row = {
    ...rest,
    phone,
    zone: realZone(who.zone),
    ...(userId ? { user_id: userId } : {}),
    key_hash: hash(key),
    ...when(at),
  };
  const table = db().from("private_calls");
  const { data: made, error: refused } = await (
    held ? table.update(row).eq("id", held.id).is("canceled_at", null) : table.insert(row)
  )
    .select(COLUMNS)
    .single();
  if (refused?.code === TAKEN) return "taken";
  if (refused) throw failed("call", refused);
  const call = callOf(made as Row);
  await noteLead(call, true);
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

/** The call ahead that an account booked. */
export async function callOfUser(userId: string): Promise<Call | null> {
  const { data, error } = await db()
    .from("private_calls")
    .select(COLUMNS)
    .eq("user_id", userId)
    .is("canceled_at", null)
    .gt("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw failed("call", error);
  return data ? callOf(data as Row) : null;
}

/** Moves it (`at`) or cancels it (null). "gone": canceled already, or it has begun. */
export async function changeCall(
  /** The secret in the family's link, or the signed-in account whose call it is. */
  by: string | { userId: string },
  at: number | null
): Promise<Call | "taken" | "gone"> {
  if (typeof by === "string" && !CALL_KEY.test(by)) return "gone";
  const mine = typeof by === "string" ? null : await callOfUser(by.userId);
  if (typeof by !== "string" && !mine) return "gone";
  const now = new Date().toISOString();
  const { data, error } = await db()
    .from("private_calls")
    .update(at === null ? { canceled_at: now, updated_at: now } : when(at))
    .eq(mine ? "id" : "key_hash", mine ? mine.id : hash(by as string))
    .is("canceled_at", null)
    .gt("starts_at", now)
    .select(COLUMNS)
    .maybeSingle();
  if (error?.code === TAKEN) return "taken";
  if (error) throw failed("call", error);
  if (!data) return "gone";
  const call = callOf(data as Row);
  await noteLead(call, at !== null);
  return call;
}
