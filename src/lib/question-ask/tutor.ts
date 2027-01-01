import "server-only";
/*
 * The one place the ask bar calls Karman's own AI (src/lib/ai). Server only. Tests pass a fake `ask`, so
 * no test calls it.
 */
import { askForm, type AiMessage } from "@/lib/ai/ask-json";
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
) => Promise<AskOutput | null | "off">;

/** The rules, then the question, then the student: what is the same for the most calls comes first. */
export const askSystem = (brief: string, known: string | null): string[] => [
  ASK_SYSTEM,
  `THE QUESTION\n${brief}`,
  ...(known ? [`NOTES ON THIS STUDENT\n${known}`] : []),
];

const askKarman: AskTutor = async (brief, messages, known, names) => {
  const answer = await askForm({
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
  if (answer.ok) return answer.said;
  return answer.why === "off" ? "off" : null;
};

/** One answer, or null when none could be had. "off": the key is refused, so trying again would not help. It
 *  never throws. */
export async function answerAsk(
  brief: string,
  messages: AiMessage[],
  known: string | null = null,
  ask: AskTutor = askKarman,
  names?: Cast
): Promise<AskOutput | null | "off"> {
  try {
    const answer = await ask(brief, messages, known, names);
    if (answer === "off") return "off";
    const reply = plainReply(answer?.reply ?? "");
    return answer && reply ? { ...answer, reply } : null;
  } catch (error) {
    console.error("[question-ask] call failed:", error instanceof Error ? error.name : "unknown");
    return null;
  }
}
