import "server-only";
/*
 * The one place the after-hours assistant calls Karman's AI (src/lib/ai). The student's and the tutor's names
 * leave as labels. Server only. Tests pass a fake `ask`, so no test calls the API.
 */
import { askJson } from "@/lib/ai/ask-json";
import type { Cast } from "@/lib/ai/names";
import { everyoneHas } from "@/lib/ai/switches";
import { DANGER_REPLY, soundsInDanger } from "@/lib/moderation/danger";
import { karmanFacts } from "./facts";
import {
  FALLBACK_REPLY,
  buildSystemPrompt,
  OUTPUT_SHAPE,
  buildUserPrompt,
  chatAssistantOutput,
  type ChatAssistantInput,
  type ChatAssistantOutput,
} from "./model";

export type AskAssistant = (
  system: string,
  user: string,
  names: Cast
) => Promise<ChatAssistantOutput | null>;

const askKarman: AskAssistant = (system, user, names) =>
  askJson({
    job: "after-hours",
    schema: chatAssistantOutput,
    shape: OUTPUT_SHAPE,
    system: [system],
    messages: [{ role: "user", content: user }],
    names,
    maxTokens: 6000,
    timeoutMs: 60_000,
    tryMs: 30_000,
  });

/** Answers one student message. It never throws: when no answer can be had, the student is told
 *  the tutor will answer, and the tutor is asked to. Words that may mean danger are never left at that. */
export async function answerAfterHours(
  input: ChatAssistantInput,
  ask: AskAssistant = askKarman
): Promise<ChatAssistantOutput> {
  try {
    const answer = await ask(
      buildSystemPrompt(karmanFacts(new Date(), await everyoneHas("tutor"))),
      buildUserPrompt(input),
      { S1: [input.studentFirstName], T1: [input.tutorFirstName] }
    );
    if (answer) return answer;
  } catch (error) {
    console.error(
      "[chat-assistant] call failed:",
      error instanceof Error ? error.message : "unknown"
    );
  }
  return soundsInDanger(input.message)
    ? { reply: DANGER_REPLY, needs_tutor: true, urgent: true }
    : { reply: FALLBACK_REPLY, needs_tutor: true, urgent: false };
}
