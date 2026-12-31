import "server-only";
/* Who hears about a Private order by email. None of these throws: a failed email never fails a payment. */
import { money } from "@/lib/billing/alert-text";
import { sayCall } from "@/lib/calls/times";
import {
  firstName,
  hoursWords,
  namesOf,
  PRIVATE_ORDER as W,
} from "@/lib/marketing/private-order-copy";
import { familyLink, hoursPaid, hoursWaiting } from "@/lib/mail/private";
import type { Mail } from "@/lib/mail/mail";
import { sendMail } from "@/lib/mail/send";
import { appUrl } from "@/lib/reserve/notify";
import { joinPath, linkPath, orderById, type Order } from "./store";

const names = (o: Order) => namesOf(o.students.map((s) => firstName(s.name)));
export const familyTitle = (o: Pick<Order, "family">) =>
  o.family ? W.family.title.replace("{family}", o.family) : W.family.titleAlone;

async function send(to: string, mail: Mail): Promise<boolean> {
  if (!to) return false;
  return sendMail(to, mail).catch((e) => {
    console.error("[private-orders] an email was not sent", e);
    return false;
  });
}

/** The zone of a family with no call to read it from is unknown: their times are Central, and say so. */
export const mailLink = (o: Order, zone = "") =>
  send(
    o.payer_email,
    familyLink({
      title: familyTitle(o),
      who: names(o),
      hours: hoursWords(o.hours),
      total: money(o.amount_cents),
      first: o.first_session ? sayCall("{day}, {time}", Date.parse(o.first_session), zone) : null,
      until: sayCall("{day}", Date.parse(o.expires_at ?? o.created_at), zone),
      url: `${appUrl()}${linkPath(o)}`,
    })
  );

export async function tellPayer(was: Order) {
  const o = (await orderById(was.id)) ?? was;
  const waiting = o.students.filter((s) => !s.joined_at);
  await send(
    o.payer_email,
    hoursPaid({
      hours: hoursWords(o.hours),
      invited: waiting.length ? namesOf(waiting.map((s) => firstName(s.name))) : null,
      call: o.made_for === "site" ? `${appUrl()}/call?paid=${o.pack}` : null,
      portal: o.made_for === "link" ? `${appUrl()}${linkPath(o)}/start` : `${appUrl()}/portal`,
    })
  );
}

/** Each student whose hours still wait for an account. */
export async function inviteStudents(was: Order) {
  const o = (await orderById(was.id)) ?? was;
  for (const s of o.students)
    if (!s.joined_at && s.email)
      await send(
        s.email,
        hoursWaiting({
          payer: firstName(o.payer_name) || null,
          hours: hoursWords(s.hours),
          url: `${appUrl()}${joinPath(s)}`,
        })
      );
}
