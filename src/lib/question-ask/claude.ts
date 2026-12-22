import "server-only";
/*
 * The one place the ask bar calls Claude. Server only: the API key never reaches a browser. Tests pass a
 * fake `ask`, so no test calls the API.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { plainReply } from "@/lib/site-ask/model";
import { ASK_SYSTEM, QUESTION_ASK_MODEL, askOutput, type AskOutput } from "./model";

export type AskTutor = (
  brief: string,
  messages: Anthropic.MessageParam[]
) => Promise<AskOutput | null>;

let client: Anthropic | null = null;

const askClaude: AskTutor = async (brief, messages) => {
  client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 });
  const response = await client.messages.parse({
    model: QUESTION_ASK_MODEL,
    // room to think: a short answer about a math question still has to be worked out first
    max_tokens: 4000,
    thinking: { type: "adaptive" },
    output_config: { effort: "medium", format: zodOutputFormat(askOutput) },
    // the question is the same for everything asked about it, so a second ask reads it from the cache
    system: [
      { type: "text", text: ASK_SYSTEM },
      { type: "text", text: brief, cache_control: { type: "ephemeral" } },
    ],
    messages,
  });
  if (response.stop_reason !== "end_turn") {
    console.error("[question-ask] no answer:", response.stop_reason);
    return null;
  }
  const parsed = askOutput.safeParse(response.parsed_output);
  return parsed.success ? parsed.data : null;
};

/** One answer, or null when none could be had. It never throws. */
export async function answerAsk(
  brief: string,
  messages: Anthropic.MessageParam[],
  ask: AskTutor = askClaude
): Promise<AskOutput | null> {
  try {
    const answer = await ask(brief, messages);
    const reply = plainReply(answer?.reply ?? "");
    return answer && reply ? { ...answer, reply } : null;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) console.error("[question-ask] rate limited");
    else if (error instanceof Anthropic.AuthenticationError)
      console.error("[question-ask] API key refused");
    else if (error instanceof Anthropic.APIError)
      console.error(`[question-ask] API error ${error.status}:`, error.message);
    else
      console.error("[question-ask] call failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
