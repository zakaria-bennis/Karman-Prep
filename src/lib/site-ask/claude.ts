import "server-only";
/*
 * The one place the home page's question bar calls Claude. Server only: the API key never reaches a
 * browser. Tests pass a fake `ask`, so no test calls the API.
 */
import Anthropic from "@anthropic-ai/sdk";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import {
  SITE_ASK_MODEL,
  buildMessages,
  buildSiteAskPrompt,
  onlyKnownPrices,
  plainReply,
  type AskBody,
} from "./model";

export type AskSite = (
  system: string,
  messages: Anthropic.MessageParam[]
) => Promise<string | null>;

let client: Anthropic | null = null;

const askClaude: AskSite = async (system, messages) => {
  client ??= new Anthropic({ timeout: 25_000, maxRetries: 1 });
  const response = await client.messages.create({
    model: SITE_ASK_MODEL,
    // a reply is a few sentences; the cap keeps a runaway answer from costing more
    max_tokens: 600,
    // a short answer from a fixed list of facts: low effort keeps it quick
    output_config: { effort: "low" },
    // the instructions and facts are the same for every visitor, so they are cached
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages,
  });
  if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
    console.error("[site-ask] no answer:", response.stop_reason);
    return null;
  }
  const text = response.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("")
    .trim();
  return text || null;
};

/** Answers one visitor question, or null when no answer could be had. It never throws. */
export async function answerVisitor(
  body: AskBody,
  ask: AskSite = askClaude
): Promise<string | null> {
  try {
    const facts = karmanFacts();
    const reply = await ask(buildSiteAskPrompt(facts), buildMessages(body));
    if (!reply) return null;
    const text = plainReply(reply);
    // a price the facts do not give never reaches a visitor: they are pointed to a person instead
    if (!onlyKnownPrices(text, facts)) {
      console.error("[site-ask] reply named a price the facts do not give");
      return null;
    }
    return text;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) console.error("[site-ask] rate limited");
    else if (error instanceof Anthropic.AuthenticationError)
      console.error("[site-ask] API key refused");
    else if (error instanceof Anthropic.APIError)
      console.error(`[site-ask] API error ${error.status}:`, error.message);
    else console.error("[site-ask] call failed:", error instanceof Error ? error.message : error);
    return null;
  }
}
