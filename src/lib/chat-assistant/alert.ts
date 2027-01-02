import "server-only";
/* The emails the chat sends the team: at once that a student may be in danger, and once a day that class
 * messages are not reaching Slack. They say where, never what. */
import { takeAsk } from "@/lib/question-ask/limit";
import { resend, FROM } from "@/lib/integrations/resend/client";
import { enqueueFailedEmail } from "@/lib/integrations/resend/email-queue";
import { sendCheckedEmail } from "@/lib/integrations/resend/send-checked-email";

/** A chat message whose sender may be in danger, sent or stopped (moderation/pipeline.ts). */
export const alertChatDanger = (
  clerkId: string,
  message: "sent" | "stopped" | "not kept"
): Promise<void> =>
  alertUrgent(clerkId, [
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

/** Emails about one student in a day. The first goes at once, always; past these the team already knows,
 *  and more of them would only bury the next student's. */
export const ALERTS_A_DAY = 5;

export async function alertUrgent(student: string, lines: string[]): Promise<void> {
  const to = process.env.MODERATION_ALERT_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to) {
    console.error("[chat-assistant] urgent message, and no alert address is set");
    return;
  }
  const place = await takeAsk(`urgent:${student}`, ALERTS_A_DAY).catch(() => null);
  // only a count that was read holds one back: when in doubt, it is sent
  if (place && !place.ok && place.why === "limit") {
    console.warn("[chat-assistant] another urgent message today, the team was already told");
    return;
  }
  const last = place?.ok && place.left === 0;
  const subject = "Urgent: a student may need help now";
  const words = [
    ...lines,
    ...(last
      ? [
          "",
          `This is email ${ALERTS_A_DAY} about this student today. More messages like it today are not emailed: look at their account now.`,
        ]
      : []),
  ];
  try {
    await sendCheckedEmail(resend, { from: FROM, to, subject, text: words.join("\n") });
  } catch (error) {
    console.error(
      "[chat-assistant] urgent alert was not sent, and waits to be tried again:",
      error
    );
    await tryAgain(to, subject, words, error);
  }
}

/** Into the queue of emails the provider refused: tried again within minutes, and on Today if it never goes. */
async function tryAgain(to: string, subject: string, words: string[], error: unknown) {
  const key = `urgent:${crypto.randomUUID()}`;
  const mail = { subject, peek: "", title: subject, body: words.filter(Boolean) };
  await enqueueFailedEmail({
    kind: "mail",
    payload: { id: "team/urgent", key, to, mail },
    dedupeKey: `mail:${key}`,
    error,
  }).catch((e: unknown) => console.error("[chat-assistant] urgent alert could not wait:", e));
}

/** A class message is in Karman's chat, but its copy did not reach Slack, where a tutor may read the class.
 *  One email a day: when Slack is down every message misses it. */
export async function alertSlackMissing(channel: string | null): Promise<void> {
  const to = process.env.MODERATION_ALERT_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to) return;
  const place = await takeAsk("slack-missing", 1).catch(() => null);
  if (place && !place.ok && place.why === "limit") return;
  await sendCheckedEmail(resend, {
    from: FROM,
    to,
    subject: "Class messages are not reaching Slack",
    text: [
      `A message in ${channel ?? "a class chat"} could not be copied to Slack.`,
      "",
      "The class reads it in Karman as usual. Anyone who follows the class only in Slack has not seen it: read the chat in Karman.",
      "More may be missing today. This email comes once a day, so check that Slack is connected.",
    ].join("\n"),
  }).catch((error: unknown) => console.error("[chat] the Slack alert was not sent:", error));
}
