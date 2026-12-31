import "server-only";
/* Who hears about a Private order by email. */
import { money } from "@/lib/billing/alert-text";
import { sayCall } from "@/lib/calls/times";
import {
  firstName,
  hoursWords,
  namesOf,
  PRIVATE_ORDER as W,
} from "@/lib/marketing/private-order-copy";
import { familyLink, hoursPaid, hoursWaiting } from "@/lib/mail/private";
import { sendOnce } from "@/lib/mail/again";
import { sendMail } from "@/lib/mail/send";
import { appUrl } from "@/lib/reserve/notify";
import { joinPath, linkPath, orderById, type Order } from "./store";

const names = (o: Order) => namesOf(o.students.map((s) => firstName(s.name)));
export const familyTitle = (o: Pick<Order, "family">) =>
  o.family ? W.family.title.replace("{family}", o.family) : W.family.titleAlone;

/** The founder's link, sent each time he presses "Email it"; false when it was not. The zone of a family with no
 *  call to read it from is unknown: their times are Central, and say so. */
export const mailLink = async (o: Order, zone = ""): Promise<boolean> =>
  sendMail(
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
  ).catch((e) => {
    console.error("[private-orders] an email was not sent", e);
    return false;
  });

/** Told that it is paid, once an order. Throws when it could neither be sent nor wait to be (mail/again.ts), so
 *  settling is tried again. */
export async function tellPayer(was: Order) {
  const o = (await orderById(was.id)) ?? was;
  if (!o.payer_email) return;
  const waiting = o.for_self ? [] : o.students.filter((s) => !s.joined_at);
  await sendOnce({
    id: "private-paid",
    key: `private-paid:${o.id}`,
    userId: o.payer_id,
    to: o.payer_email,
    mail: hoursPaid({
      hours: hoursWords(o.hours),
      invited: waiting.length ? namesOf(waiting.map((s) => firstName(s.name))) : null,
      call: o.made_for === "site" ? `${appUrl()}/call?paid=${o.pack}` : null,
      portal: o.made_for === "link" ? `${appUrl()}${linkPath(o)}/start` : `${appUrl()}/portal`,
    }),
  });
}

/** Each student whose hours still wait for them, once each. Throws as tellPayer does, after trying them all. */
export async function inviteStudents(was: Order) {
  const o = (await orderById(was.id)) ?? was;
  if (o.for_self) return;
  const sent = await Promise.allSettled(
    o.students
      .filter((s) => !s.joined_at && s.email)
      .map((s) =>
        sendOnce({
          id: "private-invite",
          key: `private-invite:${s.id}`,
          userId: null,
          to: s.email,
          mail: hoursWaiting({
            payer: firstName(o.payer_name) || null,
            hours: hoursWords(s.hours),
            url: `${appUrl()}${joinPath(s)}`,
          }),
        })
      )
  );
  const failed = sent.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}
