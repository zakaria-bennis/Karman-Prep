/*
 * Sends one email from the set beside this file to one person. Every email a student, a parent or a tutor gets
 * goes through here. Throws when the provider refuses it, so the caller can say so or try again. Server only.
 */
import type { CreateEmailOptions } from "resend";
import { isErased } from "@/lib/account/erased";
import { stopHeaders } from "@/lib/email-stop/link";
import { POSTAL_ADDRESS } from "@/lib/marketing/offer";
import { captured } from "./capture";
import { drawMail, type Mail } from "./mail";

export interface SendExtras {
  /** Where this reader turns these emails off; also given to the mail program itself. */
  stop?: string;
  attachments?: CreateEmailOptions["attachments"];
  /** Who a reply goes to, when it isn't Karman: the outside tutor who wrote. */
  replyTo?: string;
  /** One name for this exact email: the provider sends it once, however often it is asked within a day. */
  once?: string;
}

/** True when it went out (or was written to DEV_MAIL_LOG); false when email is switched off. */
export async function sendMail(to: string, mail: Mail, x: SendExtras = {}): Promise<boolean> {
  if (isErased(to)) return true; // nobody is there any more
  if (mail.offer && !(x.stop && POSTAL_ADDRESS.trim())) {
    console.warn(
      "[mail] an advertising email was held back: no postal address, or no way to stop it"
    );
    return false;
  }
  const { subject, html, text } = drawMail(mail, { stop: x.stop });
  if (await captured(subject, text.split("\n"), to).catch(() => false)) return true;
  if (!process.env.RESEND_API_KEY) return false;
  // loaded only on a real send: the client refuses to start without a key
  const [{ FROM, resend }, { sendCheckedEmail }] = await Promise.all([
    import("@/lib/integrations/resend/client"),
    import("@/lib/integrations/resend/send-checked-email"),
  ]);
  const email = {
    from: FROM,
    to,
    subject,
    html,
    text,
    ...(x.replyTo ? { replyTo: x.replyTo } : {}),
    ...(x.attachments ? { attachments: x.attachments } : {}),
    ...(x.stop ? { headers: stopHeaders(x.stop) } : {}),
  };
  await (x.once
    ? sendCheckedEmail(resend, email, { idempotencyKey: x.once })
    : sendCheckedEmail(resend, email));
  return true;
}
