import "server-only";
/*
 * The two emails the school portal sends: a teacher's nudge to a student, and an invite to a new teacher
 * (src/lib/mail). Neither ever throws: with email switched off, as locally, or refused, it returns false and the
 * portal still records the nudge or the invite.
 */
import type { Mail } from "@/lib/mail/mail";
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

export const sendNudgeEmail = (
  to: string,
  m: { firstName: string; teacher: string; school: string; about: string }
): Promise<boolean> =>
  send(to, nudge({ ...m, first: m.firstName, url: `${appUrl()}/dashboard/student?page=homework` }));

export const sendInviteEmail = (
  to: string,
  m: { from: string; school: string; role: "admin" | "teacher" }
): Promise<boolean> =>
  send(to, schoolInvite({ ...m, admin: m.role === "admin", url: `${appUrl()}/school` }));
