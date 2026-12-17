import "server-only";
/*
 * The two emails the school portal sends: a teacher's nudge to a student, and an invite to a new
 * teacher. Plain, short and in the school's name. With email switched off (no RESEND_API_KEY, as
 * locally), a send returns false and the portal still records the nudge or the invite.
 */
import { EMAIL_ON, FROM, resend } from "@/lib/integrations/resend/client";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!
  );

function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://karmanprep.com").replace(/\/$/, "");
}

function page(lines: string[], button: { label: string; href: string }): string {
  return `<div style="font:16px/1.5 -apple-system,Segoe UI,sans-serif;color:#1d1a22;max-width:480px">
${lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join("\n")}
<p style="margin:22px 0"><a href="${esc(button.href)}" style="background:#2449b8;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">${esc(button.label)}</a></p>
<p style="margin:0;color:#6b6772;font-size:13px">Karman</p></div>`;
}

async function send(to: string, subject: string, html: string): Promise<boolean> {
  if (!EMAIL_ON) return false;
  try {
    await sendCheckedEmail(resend, { from: FROM, to, subject, html });
    return true;
  } catch (e) {
    console.error("[school] email was not sent", e);
    return false;
  }
}

/** "Ms. Rivera sent you a nudge" with what it is about and a button into the portal. */
export function sendNudgeEmail(
  to: string,
  m: { firstName: string; teacher: string; school: string; about: string }
): Promise<boolean> {
  return send(
    to,
    `A nudge from ${m.teacher}`,
    page([`Hi ${m.firstName},`, `${m.teacher} at ${m.school} sent you a nudge.`, m.about], {
      label: "Open Karman",
      href: `${appUrl()}/dashboard/student?page=homework`,
    })
  );
}

export function sendInviteEmail(
  to: string,
  m: { from: string; school: string; role: "admin" | "teacher" }
): Promise<boolean> {
  return send(
    to,
    `Join ${m.school} on Karman`,
    page(
      [
        `${m.from} added you to ${m.school} on Karman as ${m.role === "admin" ? "an admin" : "a teacher"}.`,
        "Sign in with this email address and your classes open.",
      ],
      { label: "Open your classes", href: `${appUrl()}/school` }
    )
  );
}
