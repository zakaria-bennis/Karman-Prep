// What is the same on the server and in the browser for Chat's extras.
import { z } from "zod";
import { CONTACT } from "@/lib/marketing/offer";

/** Said where a refund has closed the chat with a class's tutor (refunded.ts). The email follows it. */
export const CLOSED_WORDS = "This chat is closed. Email us at";
export const CHAT_CLOSED = `${CLOSED_WORDS} ${CONTACT.support}`;

/** The longest message a student, tutor or parent may send (2026-11-22: there was no limit, and the
 *  database has a 500 MB cap). The box stops typing there; the server refuses anything longer. */
export const MESSAGE_MAX = 2000;

/** Every reaction a message can be given (drawn in src/app/dashboard/student/_portal/ChatEmoji.tsx). */
export const REACTIONS = [
  "up",
  "down",
  "wow",
  "what",
  "ha",
  "check",
  "cross",
  "fire",
  "hundred",
  "eyes",
  "bot",
  "party",
  "star",
  "bulb",
  "rocket",
  "target",
  "brain",
  "sweat",
  "fear",
  "cool",
] as const;

/** A question sent with a message, kept as it looked when it was sent. */
export const sharedQuestionSchema = z.object({
  /** The bank's question. The after-hours assistant looks its checked answer up by this
   *  (chat-assistant/sent-question.ts); the answer itself is never kept on a message. */
  id: z.string().uuid().optional().catch(undefined),
  skill: z.string().min(1).max(120),
  section: z.enum(["Reading and Writing", "Math"]),
  from: z.string().max(120),
  prompt: z.string().min(1).max(4000),
  choices: z.array(z.string().max(600)).max(6),
  flagged: z.boolean(),
});
export type SharedQuestion = z.infer<typeof sharedQuestionSchema>;

/** The question's words, as the check reads them along with the message: all that a reader is shown. */
export const questionText = (q: SharedQuestion): string =>
  ["[A practice question sent with this message]", q.skill, q.from, q.prompt, ...q.choices]
    .filter(Boolean)
    .join("\n");

/** Where someone is typing: a class's channel, or a private chat with one person. */
export const typingPlace = {
  channel: (channelId: string) => `channel:${channelId}`,
  dm: (otherUuid: string) => `dm:${otherUuid}`,
};

/** Whether a viewer may know a message exists at all. One that was stopped ("rejected") or is waiting
 *  for review ("flagged") exists only for its sender and for whoever reviews it (the class's tutor, an
 *  admin). Anyone else gets no row: not a placeholder under the sender's name, and not the reason it
 *  was stopped, which for a message about self-harm is the crisis-line text (found 2026-12-27). */
export function mayKnowOf(
  message: { sender_id: string; moderation_status: string },
  viewer: { viewerId: string; reviews: boolean }
): boolean {
  if (message.moderation_status !== "rejected" && message.moderation_status !== "flagged")
    return true;
  return viewer.reviews || message.sender_id === viewer.viewerId;
}

/** A message as its sender gets it back: without what the check noted for the reviewers. */
export function sentRow<T extends object>(row: T): Omit<T, "ai_flag_reason" | "keyword_flagged"> {
  const kept: Partial<T> & { ai_flag_reason?: unknown; keyword_flagged?: unknown } = { ...row };
  delete kept.ai_flag_reason;
  delete kept.keyword_flagged;
  return kept as Omit<T, "ai_flag_reason" | "keyword_flagged">;
}
