import "server-only";
/* The email that tells the team at once that a student may be in danger. It says where, never what. */
import { resend, FROM } from "@/lib/integrations/resend/client";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";

/** A chat message whose sender may be in danger, sent or stopped (moderation/pipeline.ts). */
export const alertChatDanger = (
  clerkId: string,
  message: "sent" | "stopped" | "not kept"
): Promise<void> =>
  alertUrgent([
    "A student wrote something in a Karman chat that may mean they are in danger.",
    "",
    `Student account: ${clerkId}`,
    message === "sent"
      ? "Read it in their chat, or in the admin portal under Moderation if it was held. It is not copied here."
      : [
          message === "stopped"
            ? "The chat's filter stopped the message, so nobody else has seen it. Read it in the admin portal, under Moderation."
            : "Their chats are paused, so the message was not sent or kept. Reach the student or a parent directly.",
          "They were told to call or text 988, or 911 in an emergency, and to tell an adult they trust.",
        ].join(" "),
  ]);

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
