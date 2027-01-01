import "server-only";
/* The emails the chat sends the team: at once that a student may be in danger, and once a day that class
 * messages are not reaching Slack. They say where, never what. */
import { takeAsk } from "@/lib/question-ask/limit";
import { resend, FROM } from "@/lib/integrations/resend/client";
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
          "They were told to call 911 or Poison Control if they are hurt or took something, or 988, and to tell an adult they trust.",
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
  await sendCheckedEmail(resend, {
    from: FROM,
    to,
    subject: "Urgent: a student may need help now",
    text: [
      ...lines,
      ...(last
        ? [
            "",
            `This is email ${ALERTS_A_DAY} about this student today. More messages like it today are not emailed: look at their account now.`,
          ]
        : []),
    ].join("\n"),
  }).catch((error: unknown) => console.error("[chat-assistant] urgent alert was not sent:", error));
}

/** One email a day about one kind of trouble: while it lasts, every message would send another. One that was not
 *  sent does not count, so the next time tries again. */
export async function tellOnceADay(what: string, subject: string, lines: string[]): Promise<void> {
  const to = process.env.MODERATION_ALERT_EMAIL || process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!to) return;
  const place = await takeAsk(what, 1).catch(() => null);
  if (place && !place.ok && place.why === "limit") return;
  try {
    await sendCheckedEmail(resend, { from: FROM, to, subject, text: lines.join("\n") });
  } catch (error) {
    console.error(`[alert] the ${what} email was not sent:`, error);
    if (place?.ok) await place.giveBack();
  }
}

/** A class message is in Karman's chat, but its copy did not reach Slack, where a tutor may read the class. */
export const alertSlackMissing = (channel: string | null): Promise<void> =>
  tellOnceADay("slack-missing", "Class messages are not reaching Slack", [
    `A message in ${channel ?? "a class chat"} could not be copied to Slack.`,
    "",
    "The class reads it in Karman as usual. Anyone who follows the class only in Slack has not seen it: read the chat in Karman.",
    "More may be missing today. This email comes once a day, so check that Slack is connected.",
  ]);

/** The AI check on chat messages gives no answer (moderation/recheck.ts). */
export const CHECK_DOWN: Parameters<typeof tellOnceADay> = [
  "check-down",
  "The check on chat messages is not answering",
  [
    "Chat goes on. Messages in words are delivered when the word list and the second safety check find nothing. Photos wait, and so do words the second check could not read.",
    "",
    "Karman tries again every two minutes. Waiting messages then go out by themselves, and a bad one that was delivered is taken down.",
    "If this lasts, look at the AI page in the admin portal. Held messages are under Moderation, and can be let through by hand.",
  ],
];
