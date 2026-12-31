"use server";

// The free call before private tutoring (CallForm.tsx, CallKept.tsx): its open times, booking one, moving it and
// canceling it. Everything is checked with Zod here (the screen's own checks are only a convenience). The
// call is kept in private_calls, where the database refuses two families at one time (src/lib/calls/store.ts).
// Nothing is charged and no account is made.
import { z } from "zod";
import { callerOf } from "@/lib/calls/caller";
import { bookCall, CALL_KEY, changeCall, takenTimes } from "@/lib/calls/store";
import { tellCall, tellLost } from "@/lib/calls/tell";
import { isCallTime } from "@/lib/calls/times";
import { addToWaitlist } from "@/lib/integrations/resend/emails";
import { okEmail, okName, okPhone, savedName } from "@/lib/marketing/lead-rules";
import { PRIVATE_PACKAGES } from "@/lib/marketing/offer";
import { SITE } from "@/lib/marketing/site-copy";
import { reservingAccount } from "@/lib/reserve/buyer";
import { connectionRoomToday } from "@/lib/security/day-limit";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";

export type BookResult =
  /** `key`: the secret in the family's own link to move or cancel it. */
  | { ok: true; key: string | null }
  | { ok: false; fields: Partial<Record<string, string>> }
  | { ok: false; error: "server" | "taken" | "held" | "many" };
export type ChangeResult =
  | { ok: true }
  | { ok: false; error: "server" | "taken" | "gone" | "slot" | "signed-out" };

const BOOKING = z.object({
  email: z
    .string()
    .trim()
    .max(254)
    .refine(okEmail, { message: SITE["form error email"] })
    .transform((v) => v.toLowerCase()),
  /** Tidied before the length checks. */
  name: z
    .string()
    .transform(savedName)
    .refine((v) => v.length <= 60 && okName(v), { message: SITE["form error your name"] }),
  phone: z.string().trim().max(24).refine(okPhone, { message: SITE["form error phone"] }),
  at: z.number().refine((at) => isCallTime(at), { message: SITE["form error slot"] }),
  plan: z.enum(["", ...PRIVATE_PACKAGES.map((p) => p.name)]).optional(),
  zone: z.string().max(60).optional(),
  /** A hidden field people never see; anything in it means a bot filled the form. */
  company: z.literal("").optional(),
});
export type Booking = z.input<typeof BOOKING>;

/** Calls booked in a day from one connection: a family needs one, and a school shares one connection. */
const A_DAY = 10;

/** No database on a developer's computer or a preview: the form can still be walked through. */
const pretend = () =>
  process.env.NODE_ENV !== "production" &&
  !(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** When calls already are, so their times are not offered. An unread list offers them all: the database
 *  still refuses a taken one. */
export async function takenCallTimes(): Promise<number[]> {
  if (pretend() || !(await withinLimit("track", await actionIp()))) return [];
  return takenTimes().catch((e) => {
    console.error("[calls] the taken times did not load", e);
    return [];
  });
}

export async function bookFreeCall(input: Booking): Promise<BookResult> {
  const parsed = BOOKING.safeParse(input);
  if (!parsed.success) {
    const fields: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fields[key] ??= issue.message;
    }
    // a filled trap gets the same quiet "done" a person gets, so the bot learns nothing
    if (fields.company) return { ok: true, key: null };
    return { ok: false, fields };
  }
  // each request is saved and emailed to the founder: one visitor cannot send a stream of them
  const address = await actionIp();
  if (!(await withinLimit("form", address))) return { ok: false, error: "many" };
  if (pretend()) return { ok: true, key: null };
  if (!(await connectionRoomToday("call", address, A_DAY))) return { ok: false, error: "many" };
  const { at, email, name, phone, plan, zone } = parsed.data;
  const who = { email, name, phone, plan: plan || null, zone: zone ?? "" };
  try {
    // an admin viewing the site as somebody books nothing in their name
    const account = await reservingAccount().catch(() => null);
    const by = account ? await callerOf(account.clerkId).catch(() => null) : null;
    const done = await bookCall({ ...who, by }, at);
    if (typeof done === "string") return { ok: false, error: done };
    await Promise.allSettled([
      addToWaitlist(email),
      tellCall(done.call, done.moved ? "moved" : "booked", done.key),
    ]);
    return { ok: true, key: done.key };
  } catch (e) {
    console.error("[calls] could not book", e);
    await tellLost(who, at);
    return { ok: false, error: "server" };
  }
}

/** The secret in a family's link, or "mine": the call of the account that is signed in. */
const KEY = z.union([z.literal("mine"), z.string().regex(CALL_KEY)]);

async function change(key: string, at: number | null): Promise<ChangeResult> {
  if (!KEY.safeParse(key).success) return { ok: false, error: "gone" };
  if (!(await withinLimit("form", await actionIp()))) return { ok: false, error: "server" };
  try {
    const account = key === "mine" ? await reservingAccount() : null;
    if (key === "mine" && !account) return { ok: false, error: "signed-out" };
    const by = account ? await callerOf(account.clerkId) : key;
    if (!by) return { ok: false, error: "gone" };
    const done = await changeCall(by, at);
    if (typeof done === "string") return { ok: false, error: done };
    await tellCall(done, at === null ? "canceled" : "moved", key);
    return { ok: true };
  } catch (e) {
    console.error("[calls] could not change", e);
    return { ok: false, error: "server" };
  }
}

export async function moveFreeCall(key: string, at: number): Promise<ChangeResult> {
  const time = z.number().safeParse(at);
  if (!time.success || !isCallTime(time.data)) return { ok: false, error: "slot" };
  return change(key, time.data);
}

export async function cancelFreeCall(key: string): Promise<ChangeResult> {
  return change(key, null);
}
