import "server-only";
/*
 * The one place the after-hours assistant calls Claude. Server only: the API key never reaches a
 * browser. Tests pass a fake `ask`, so no test calls the API.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { noteClaude } from "@/lib/ai/ledger";
import { everyoneHas } from "@/lib/ai/switches";
import { DANGER_REPLY, soundsInDanger } from "@/lib/moderation/danger";
import { karmanFacts } from "./facts";
import {
  CHAT_ASSISTANT_MODEL,
  FALLBACK_REPLY,
  buildSystemPrompt,
  buildUserPrompt,
  chatAssistantOutput,
  type ChatAssistantInput,
  type ChatAssistantOutput,
} from "./model";

export type AskAssistant = (system: string, user: string) => Promise<ChatAssistantOutput | null>;

/** The longest one answer may take, both tries and the wait between them together. */
const MOST_MS = 30_000;
let client: Anthropic | null = null;

const askClaude: AskAssistant = async (system, user) => {
  // the library is large and most requests never ask, so it is loaded with the first question
  const [{ default: Client }, { zodOutputFormat }] = await Promise.all([
    import("@anthropic-ai/sdk"),
    import("@anthropic-ai/sdk/helpers/zod"),
  ]);
  client ??= new Client({ maxRetries: 1 });
  const response = await client.messages.parse(
    {
      model: CHAT_ASSISTANT_MODEL,
      max_tokens: 4000,
      // it thinks before answering (a worked solution has to be right); medium is this model's default
      thinking: { type: "adaptive" },
      output_config: { effort: "medium", format: zodOutputFormat(chatAssistantOutput) },
      // the instructions and facts are the same for every student, so they are cached
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: user }],
    },
    { signal: AbortSignal.timeout(MOST_MS) }
  );
  await noteClaude("after-hours", response);
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    console.error("[chat-assistant] no answer:", response.stop_reason);
    return null;
  }
  const parsed = chatAssistantOutput.safeParse(response.parsed_output);
  return parsed.success ? parsed.data : null;
};

/** Answers one student message. It never throws: when no answer can be had, the student is told
 *  the tutor will answer, and the tutor is asked to. Words that may mean danger are never left at that. */
export async function answerAfterHours(
  input: ChatAssistantInput,
  ask: AskAssistant = askClaude
): Promise<ChatAssistantOutput> {
  try {
    const answer = await ask(
      buildSystemPrompt(karmanFacts(new Date(), await everyoneHas("tutor"))),
      buildUserPrompt(input)
    );
    if (answer) return answer;
  } catch (error) {
    // an answer from the API that is an error carries its status
    const status = error instanceof Error && "status" in error ? error.status : undefined;
    const said = error instanceof Error ? error.message : error;
    if (status === 429) console.error("[chat-assistant] rate limited");
    else if (status === 401) console.error("[chat-assistant] API key refused");
    else if (status) console.error(`[chat-assistant] API error ${status}:`, said);
    else console.error("[chat-assistant] call failed:", said);
  }
  return soundsInDanger(input.message)
    ? { reply: DANGER_REPLY, needs_tutor: true, urgent: true }
    : { reply: FALLBACK_REPLY, needs_tutor: true, urgent: false };
}
