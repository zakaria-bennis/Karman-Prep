import "server-only";
/*
 * The one place the ask bar calls Karman's own AI (src/lib/ai). Server only. Tests pass a fake `ask`, so
 * no test calls it.
 */
import { askJson, type AiMessage } from "@/lib/ai/ask-json";
import type { Cast } from "@/lib/ai/names";
import { plainReply } from "@/lib/site-ask/model";
import { ASK_SHAPE, ASK_SYSTEM, askOutput, type AskOutput } from "./model";

export type AskTutor = (
  brief: string,
  messages: AiMessage[],
  /** What is known of the student (student-memory/notes.ts tellTutor). */
  known: string | null,
  /** The student's name, to be taken out where they typed it themselves. */
  names?: Cast
) => Promise<AskOutput | null>;

/** The rules, then the question, then the student: what is the same for the most calls comes first. */
export const askSystem = (brief: string, known: string | null): string[] => [
  ASK_SYSTEM,
  `THE QUESTION\n${brief}`,
  ...(known ? [`NOTES ON THIS STUDENT\n${known}`] : []),
];

const askKarman: AskTutor = (brief, messages, known, names) =>
  askJson({
    job: "tutor",
    schema: askOutput,
    shape: ASK_SHAPE,
    system: askSystem(brief, known),
    messages,
    names,
    // room to think harder when a setting says so; only what is written is paid for
    maxTokens: 16_000,
    timeoutMs: 40_000,
    tryMs: 25_000,
  });

/** One answer, or null when none could be had. It never throws. */
export async function answerAsk(
  brief: string,
  messages: AiMessage[],
  known: string | null = null,
  ask: AskTutor = askKarman,
  names?: Cast
): Promise<AskOutput | null> {
  try {
    const answer = await ask(brief, messages, known, names);
    const reply = plainReply(answer?.reply ?? "");
    return answer && reply ? { ...answer, reply } : null;
  } catch (error) {
    console.error("[question-ask] call failed:", error instanceof Error ? error.name : "unknown");
    return null;
  }
}
