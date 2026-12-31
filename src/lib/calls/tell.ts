import "server-only";
/*
 * Who hears about a free call: the founder, with an invite his calendar takes (a moved call moves there, a
 * canceled one leaves it), and the family, once the "call-booked" email is switched on in Admin, Emails.
 */
import { FROM, resend } from "@/lib/integrations/resend/client";
import { callBooked } from "@/lib/mail/parent";
import { postNow } from "@/lib/mail/post";
import { CALL_MINUTES } from "@/lib/marketing/offer";
import { appUrl } from "@/lib/reserve/notify";
import type { Call } from "./store";
import { CALL_MS, clockIn, dayIn, sayCall, zoneName } from "./times";

export type CallNews = "booked" | "moved" | "canceled";
const SUBJECT: Record<CallNews, string> = {
  booked: "New free call",
  moved: "Free call moved",
  canceled: "Free call canceled",
};
const CENTRAL = "America/Chicago";
const inWords = (at: number, zone: string) =>
  `${dayIn(at, zone)}, ${clockIn(at, zone)} ${zoneName(at, zone)}`;

/** A calendar invite, so opening the email changes the founder's calendar. */
export function callInvite(c: Call, news: CallNews, to: string): string {
  const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const clean = (v: string) =>
    v
      .replace(/[\\;,]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const off = news === "canceled";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Karman Prep//Free call//EN",
    `METHOD:${off ? "CANCEL" : "REQUEST"}`,
    "BEGIN:VEVENT",
    `UID:call-${c.id}@karmanprep.com`,
    `SEQUENCE:${c.changed}`,
    `STATUS:${off ? "CANCELLED" : "CONFIRMED"}`,
    `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART:${stamp(c.at)}`,
    `DTEND:${stamp(c.at + CALL_MS)}`,
    `SUMMARY:Karman free call: ${clean(c.name)}`,
    `DESCRIPTION:Phone ${clean(c.phone)} · ${clean(c.email)}${c.plan ? ` · ${clean(c.plan)}` : ""}`,
    `ORGANIZER;CN=Karman Prep:mailto:${to}`,
    `ATTENDEE;CN=Karman Prep;RSVP=TRUE:mailto:${to}`,
    ...(off
      ? []
      : [
          "BEGIN:VALARM",
          "TRIGGER:-PT15M",
          "ACTION:DISPLAY",
          "DESCRIPTION:Karman free call",
          "END:VALARM",
        ]),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

async function tellFounder(c: Call, news: CallNews): Promise<void> {
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to || !process.env.RESEND_API_KEY) return;
  const method = news === "canceled" ? "CANCEL" : "REQUEST";
  const { error } = await resend.emails.send({
    from: FROM,
    to,
    replyTo: c.email,
    subject: `${SUBJECT[news]}: ${c.name}`,
    text: [
      inWords(c.at, CENTRAL),
      ...(!c.zone || c.zone === CENTRAL ? [] : [`For them: ${inWords(c.at, c.zone)}`]),
      `Phone: ${c.phone}`,
      `Email: ${c.email}`,
      ...(c.plan ? [`About: ${c.plan}`] : []),
    ].join("\n"),
    attachments: [
      {
        filename: "karman-call.ics",
        content: Buffer.from(callInvite(c, news, to)).toString("base64"),
        contentType: `text/calendar; method=${method}; charset=utf-8`,
      },
    ],
  });
  if (error) console.error("[calls] the founder's email failed:", error.message ?? "unknown");
}

/** Best effort: the call is already kept. `key`: the secret of the family's own link, or "mine" for the call of a
 *  signed-in account. */
export async function tellCall(c: Call, news: CallNews, key: string): Promise<void> {
  await Promise.allSettled([
    tellFounder(c, news),
    news === "canceled"
      ? null
      : postNow({
          id: "parent/call-booked",
          about: `call:${c.id}:${c.changed}`,
          userId: null,
          to: c.email,
          mail: callBooked({
            day: dayIn(c.at, c.zone),
            time: sayCall("{time}", c.at, c.zone),
            minutes: CALL_MINUTES,
            url: `${appUrl()}/call?c=${key}`,
          }),
        }),
  ]);
}

/** A request that could not be kept: the founder still hears who asked. */
export async function tellLost(who: Pick<Call, "name" | "email" | "phone">, at: number) {
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to || !process.env.RESEND_API_KEY) return;
  await resend.emails
    .send({
      from: FROM,
      to,
      replyTo: who.email,
      subject: `A free call that was not saved: ${who.name}`,
      text: [
        "The site told them it didn't go through. This email is the only record.",
        `They picked: ${inWords(at, CENTRAL)}`,
        `Phone: ${who.phone}`,
        `Email: ${who.email}`,
      ].join("\n"),
    })
    .catch((e: unknown) => console.error("[calls] the founder's email failed", e));
}
