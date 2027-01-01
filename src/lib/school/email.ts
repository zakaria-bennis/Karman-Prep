import "server-only";
/*
 * The two emails the school portal sends: a teacher's nudge to students, and an invite to a new teacher
 * (src/lib/mail). Neither ever throws: with email switched off, as locally, or refused, it returns false and the
 * portal still records the nudge or the invite.
 */
import { isErased } from "@/lib/account/erased";
import { captured } from "@/lib/mail/capture";
import { drawMail, type Mail } from "@/lib/mail/mail";
import { sendMail } from "@/lib/mail/send";
import { nudge } from "@/lib/mail/student";
import { schoolInvite } from "@/lib/mail/tutor";

const appUrl = () =>
  (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com").replace(/\/$/, "");

async function send(to: string, mail: Mail): Promise<boolean> {
  try {
    return await sendMail(to, mail);
  } catch (e) {
    console.error("[school] email was not sent", e);
    return false;
  }
}

/** How many emails the provider takes in one request, and how many requests are open at once. */
const A_REQUEST = 100;
const TOGETHER = 2;
/** The provider takes a few requests a second; one over that is asked again after a moment. */
const TRIES = 5;
const WAIT_MS = 1000;

/** The same nudge to many students, a hundred to a request: one request for each email took a big school past
 *  the provider's requests a second, and most were refused. Says for each address, in order, whether it went. */
export async function sendNudges(
  to: readonly string[],
  m: { teacher: string; school: string; about: string }
): Promise<boolean[]> {
  const went = to.map(() => false);
  const mail = nudge({ ...m, first: "", url: `${appUrl()}/dashboard/student?page=homework` });
  const { subject, html, text } = drawMail(mail);
  const waiting: number[] = [];
  for (const [i, address] of to.entries()) {
    // nobody is there any more, or a local test keeps its emails in a file
    if (
      isErased(address) ||
      (await captured(subject, text.split("\n"), address).catch(() => false))
    )
      went[i] = true;
    else waiting.push(i);
  }
  if (!process.env.RESEND_API_KEY || !waiting.length) return went;
  const { FROM, resend } = await import("@/lib/integrations/resend/client");
  const parts: number[][] = [];
  for (let i = 0; i < waiting.length; i += A_REQUEST) parts.push(waiting.slice(i, i + A_REQUEST));
  const sendPart = async (part: number[]) => {
    const emails = part.map((i) => ({ from: FROM, to: to[i], subject, html, text }));
    // asked again, the same request is never sent twice
    const how = { batchValidation: "permissive", idempotencyKey: crypto.randomUUID() } as const;
    for (let tries = 1; ; tries += 1) {
      const { data, error } = await resend.batch.send(emails, how);
      if (!error) {
        const refused = new Set(data.errors?.map((x) => x.index));
        part.forEach((i, at) => (went[i] = !refused.has(at)));
        return;
      }
      if (error.name !== "rate_limit_exceeded" || tries === TRIES) throw new Error(error.name);
      await new Promise((r) => setTimeout(r, WAIT_MS * tries));
    }
  };
  for (let i = 0; i < parts.length; i += TOGETHER)
    await Promise.all(
      parts
        .slice(i, i + TOGETHER)
        .map((part) => sendPart(part).catch((e) => console.error("[school] nudges not sent", e)))
    );
  return went;
}

export const sendInviteEmail = (
  to: string,
  m: { from: string; school: string; role: "admin" | "teacher" }
): Promise<boolean> =>
  send(to, schoolInvite({ ...m, admin: m.role === "admin", url: `${appUrl()}/school` }));
