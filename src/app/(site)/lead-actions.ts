"use server";

// The marketing site's lead form: the private-tutoring strategy call (CallForm.tsx).
// It is checked with Zod here (the screen's own checks are only a convenience),
// recorded in `marketing_leads` with its answers, added to the Resend audience, and sent to the admin inbox
// so someone follows up. Nothing is charged and no account is made.
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { FROM, resend } from "@/lib/integrations/resend/client";
import { addToWaitlist } from "@/lib/integrations/resend/emails";
import { keepLead } from "@/lib/marketing/keep-lead";
import {
  okEmail,
  okName,
  okPhone,
  okSlot,
  savedName,
  slotInWindow,
  type LeadForm,
} from "@/lib/marketing/lead-rules";
import { CALL_MINUTES, PRIVATE_PACKAGES, type LeadSource } from "@/lib/marketing/offer";
import { SITE } from "@/lib/marketing/site-copy";
import { FORM_A_DAY, connectionRoomToday } from "@/lib/security/day-limit";
import { actionIp, withinLimit } from "@/lib/security/rate-limit";
import { createAdminClient } from "@/lib/supabase/server";

export type LeadResult =
  | { ok: true }
  | { ok: false; fields: Partial<Record<string, string>> }
  | { ok: false; error: "server" | "many" };

const email = z
  .string()
  .trim()
  .max(254)
  .refine(okEmail, { message: SITE["form error email"] })
  .transform((v) => v.toLowerCase());
/** A name, tidied before the length checks. */
const personName = (message: string) =>
  z.string().transform(savedName).pipe(z.string().min(1, { message }).max(80, { message }));
/** A hidden field people never see; anything in it means a bot filled the form. */
const trap = z.literal("").optional();

const SCHEMAS = {
  // the free call: who to ask for, the number to text, and the time they picked
  call: z.object({
    email,
    name: personName(SITE["form error your name"]).refine(okName, {
      message: SITE["form error your name"],
    }),
    phone: z.string().trim().max(24).refine(okPhone, { message: SITE["form error phone"] }),
    slot: z
      .string()
      .refine((v) => okSlot(v) && slotInWindow(v), { message: SITE["form error slot"] }),
    plan: z.enum(["", ...PRIVATE_PACKAGES.map((p) => p.name)]).optional(),
    // the visitor's own time zone, so the time they saw can be worked out from the Central one
    zone: z.string().max(60).optional(),
    company: trap,
  }),
} satisfies Record<LeadForm, z.ZodType>;

const LABELS: Record<LeadForm, string> = {
  call: "Private tutoring strategy call",
};

const FORMS = z.enum(["call"]) satisfies z.ZodType<LeadForm>;

export async function submitLead(
  form: LeadForm,
  input: Record<string, string>
): Promise<LeadResult> {
  // the form name comes from the browser too: anything else (even "constructor") is refused calmly
  const which = FORMS.safeParse(form);
  if (!which.success) return { ok: false, error: "server" };
  const schema = SCHEMAS[which.data];
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fields[key] ??= issue.message;
    }
    // a filled trap gets the same quiet "done" a person gets, so the bot learns nothing
    if (fields.company) return { ok: true };
    return { ok: false, fields };
  }
  // each request is saved and emailed to the founder: one visitor cannot send a stream of them
  const address = await actionIp();
  if (!(await withinLimit("form", address))) return { ok: false, error: "server" };
  if (!(await connectionRoomToday("call", address, FORM_A_DAY)))
    return { ok: false, error: "many" };
  const data = parsed.data as Record<string, string | undefined>;
  const source: LeadSource = "private";
  const details = Object.fromEntries(
    (["phone", "slot", "zone", "plan"] as const)
      .filter((k) => data[k])
      .map((k) => [k, data[k] as string])
  );

  const dbReady = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  let saved = false;
  try {
    if (dbReady) {
      await keepLead(createAdminClient() as unknown as SupabaseClient, {
        email: data.email as string,
        source,
        name: data.name ?? null,
        details,
      });
      saved = true;
    } else if (process.env.NODE_ENV === "production") {
      throw new Error("marketing_leads is not configured");
    }
  } catch (error) {
    console.error(
      "[lead] could not record the lead:",
      (error as { message?: string })?.message ?? "unknown"
    );
  }

  if (!saved && (dbReady || process.env.NODE_ENV === "production")) {
    // Until the live database has its marketing_leads table (founder, 2026-10-26), the admin inbox is the
    // record: the lead counts as received only if that email goes out.
    const sent = await notifyAdmin(form, data, details, source, true).catch(() => false);
    if (!sent) return { ok: false, error: "server" };
    await Promise.allSettled([addToWaitlist(data.email as string)]);
    return { ok: true };
  }

  // Best effort from here: the lead is already safe in the database.
  await Promise.allSettled([
    addToWaitlist(data.email as string),
    notifyAdmin(form, data, details, source, false),
  ]);
  return { ok: true };
}

/** "2026-11-19 5:15 pm" in Central Time, as a moment. Null if it cannot be read. */
function callStart(slot: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(00|15|30|45) (am|pm)$/.exec(slot);
  if (!m) return null;
  const hour = (Number(m[4]) % 12) + (m[6] === "pm" ? 12 : 0) + Number(m[5]) / 60;
  const noon = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  const central = Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Chicago",
      hour: "numeric",
      hourCycle: "h23",
    }).format(noon)
  );
  return new Date(noon.getTime() + (hour - central) * 36e5);
}

/** When to call, in words that cannot be read as another hour: whose clock it is, and the caller's own beside it. */
function callTimes(start: Date, zone = ""): string[] {
  const at = (timeZone: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(start);
  const central = at("America/Chicago");
  const lines = [`Call at: ${central}, Central Time`];
  try {
    const theirs = at(zone);
    if (zone && theirs !== central) lines.push(`On their clock: ${theirs} (${zone})`);
  } catch {
    // a zone this server does not know: the Central time stands alone
  }
  return lines;
}

/** A calendar invite for the free call, so opening the email puts it on the founder's calendar. */
function callInvite(start: Date, data: Record<string, string | undefined>, to: string): string {
  const stamp = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const clean = (v: string) =>
    v
      .replace(/[\\;,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const end = new Date(start.getTime() + CALL_MINUTES * 60_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Karman Prep//Free call//EN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:call-${stamp(start)}-${clean(data.email ?? "").replace(/[^a-z0-9]/gi, "")}@karmanprep.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:Karman free call: ${clean(data.name ?? "")}`,
    `DESCRIPTION:Phone ${clean(data.phone ?? "")} · ${clean(data.email ?? "")}${data.plan ? ` · ${clean(data.plan)}` : ""}`,
    `ORGANIZER;CN=Karman Prep:mailto:${to}`,
    `ATTENDEE;CN=Karman Prep;RSVP=TRUE:mailto:${to}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    "DESCRIPTION:Karman free call",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** Sends the lead to the admin inbox. Returns whether it was accepted for delivery. */
async function notifyAdmin(
  form: LeadForm,
  data: Record<string, string | undefined>,
  details: Record<string, string>,
  source: LeadSource,
  only: boolean
): Promise<boolean> {
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to || !process.env.RESEND_API_KEY) return false;
  const start = data.slot ? callStart(data.slot) : null;
  const lines = [
    only ? "NOT saved in the database: this email is the only record of this lead. Keep it." : "",
    `Email: ${data.email}`,
    `Source: ${source}`,
    data.name ? `Name: ${data.name}` : "",
    ...(start ? callTimes(start, data.zone) : []),
    ...Object.entries(details)
      .filter(([k]) => !start || (k !== "slot" && k !== "zone"))
      .map(([k, v]) => `${k}: ${v}`),
  ].filter(Boolean);
  const { error } = await resend.emails.send({
    from: FROM,
    to,
    replyTo: data.email,
    ...(start
      ? {
          attachments: [
            {
              filename: "karman-call.ics",
              content: Buffer.from(callInvite(start, data, to)).toString("base64"),
              contentType: "text/calendar; method=REQUEST; charset=utf-8",
            },
          ],
        }
      : {}),
    subject: `New ${LABELS[form]}`,
    text: `${LABELS[form]} from karmanprep.com\n\n${lines.join("\n")}\n`,
  });
  if (error) console.error("[lead] admin email failed:", error.message ?? "unknown");
  return !error;
}
