import "server-only";
// The after-hours assistant's place in a student's chat with their tutor (founder, 2026-11-16).
// From 9 PM to 9 AM Central, a student's message to their tutor is answered at once by the
// assistant. The answer is kept in the same chat, marked as written by the assistant and never as
// the tutor, and the tutor reads everything in the morning. When the student may be in danger, the
// team is emailed at once.
import { createAdminClient } from "@/lib/supabase/server";
import { insertDirectMessage, listDirectMessages } from "@/lib/supabase/queries/chat";
import { questionOf } from "@/lib/chat/extras";
import type { SharedQuestion } from "@/lib/chat/shared";
import { skill72IdOfName } from "@/lib/bank/skills72";
import { takeAsk } from "@/lib/question-ask/limit";
import { knownOf } from "@/lib/student-memory/known";
import { alertUrgent } from "./alert";
import { answerAfterHours, type AskAssistant } from "./claude";
import { chatAssistantEnabled, isAfterHours, type ChatAssistantInput } from "./model";
import { briefOfSent } from "./sent-question";

/** Messages in a day the assistant works out an answer to, for one student. Past these it says the tutor
 *  will answer, and words of danger are still met with where to get help (claude.ts). */
export const ANSWERS_A_DAY = 40;
const rests: AskAssistant = async () => null;

/** True when a student's message to their tutor should be answered by the assistant now. */
export const assistantAnswersNow = (now: Date = new Date()): boolean =>
  chatAssistantEnabled(process.env) && isAfterHours(now);

/** The chat so far, as the assistant reads it: the newest dozen messages, oldest first. */
export function threadFor(
  rows: {
    sender_id: string;
    content: string | null;
    from_assistant?: boolean;
    moderation_status: string;
  }[],
  studentUuid: string
): ChatAssistantInput["thread"] {
  return rows
    .filter((row) => row.moderation_status === "approved" && row.content)
    .slice(0, 12)
    .reverse()
    .map((row) => ({
      from: row.sender_id === studentUuid ? "student" : row.from_assistant ? "assistant" : "tutor",
      text: row.content ?? "",
    }));
}

export async function answerInTutorChat(args: {
  studentUuid: string;
  studentClerkId: string;
  tutorUuid: string;
  cohortId: string | null;
  /** The message just sent; it is left out of the chat so far. */
  messageId: string;
  message: string;
  question?: SharedQuestion | null;
  /** The team has been told already that this student may be in danger. */
  told?: boolean;
  ask?: AskAssistant;
}): Promise<void> {
  const supa = createAdminClient();
  const place = await takeAsk(`after-hours:${args.studentClerkId}`, ANSWERS_A_DAY);
  const [{ data: people }, rows] = await Promise.all([
    supa.from("users").select("id, first_name").in("id", [args.studentUuid, args.tutorUuid]),
    // an answer without the chat so far is better than none
    listDirectMessages({
      userUuidA: args.studentUuid,
      userUuidB: args.tutorUuid,
      limit: 14,
    }).catch(() => []),
  ]);
  const first = (uuid: string) => (people ?? []).find((p) => p.id === uuid)?.first_name ?? null;
  const earlier = rows.filter((row) => row.id !== args.messageId);
  // a question sent a moment ago with no words of its own is the one being asked about
  const question = args.question ?? questionOf(rows.find((row) => row.question)?.question) ?? null;
  const [brief, known] = await Promise.all([
    question?.id ? briefOfSent(args.studentClerkId, question.id, question.choices) : null,
    knownOf({
      clerkId: args.studentClerkId,
      userId: args.studentUuid,
      skillId: question ? (skill72IdOfName(question.skill) ?? null) : null,
      questionId: question?.id ?? null,
    }),
  ]);

  const answer = await answerAfterHours(
    {
      studentFirstName: first(args.studentUuid),
      tutorFirstName: first(args.tutorUuid),
      thread: threadFor(earlier, args.studentUuid),
      message: args.message || "(The student sent a question with no message.)",
      question: question
        ? {
            skill: question.skill,
            section: question.section,
            prompt: question.prompt,
            choices: question.choices,
            brief,
          }
        : null,
      known,
    },
    place.ok ? args.ask : rests
  );

  // before the answer is kept: a chat that cannot be written to must not cost the alert
  if (answer.urgent && !args.told)
    await alertUrgent(args.studentUuid, [
      `${first(args.studentUuid) ?? "A student"} wrote to their tutor after hours, and the assistant judged that a person should be told at once.`,
      "",
      "Open the student's chat with their tutor to read it. The message is not copied here.",
    ]);

  await insertDirectMessage({
    sender_id: args.tutorUuid,
    recipient_id: args.studentUuid,
    cohort_id: args.cohortId,
    content: answer.reply,
    media_urls: [],
    moderation_status: "approved",
    keyword_flagged: false,
    ai_flagged: false,
    ai_flag_reason: null,
    rejection_message: null,
    from_assistant: true,
  });
}
