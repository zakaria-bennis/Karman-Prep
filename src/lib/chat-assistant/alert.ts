import "server-only";
/* The email that tells the team at once that a student may be in danger. It says where, never what. */
import { resend, FROM } from "@/lib/integrations/resend/client";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";

export async function alertUrgent(lines: string[]): Promise<void> {
  const to = process.env.MODERATION_ALERT_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to) {
    console.error("[chat-assistant] urgent message, and no alert address is set");
    return;
  }
  await sendCheckedEmail(resend, {
    from: FROM,
    to,
    subject: "Urgent: a student may need help now",
    text: lines.join("\n"),
  }).catch((error: unknown) => console.error("[chat-assistant] urgent alert was not sent:", error));
}
