import "server-only";
/*
 * The one place the home page's question bar calls Claude. Server only: the API key never reaches a
 * browser. Tests pass a fake `ask`, so no test calls the API.
 */
import Anthropic from "@anthropic-ai/sdk";
import { noteClaude } from "@/lib/ai/ledger";
import { everyoneHas } from "@/lib/ai/switches";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import {
  SITE_ASK_MODEL,
  buildMessages,
  buildSiteAskPrompt,
  dropMetaTalk,
  fitReply,
  onlyKnownPrices,
  plainReply,
  promisesTooMuch,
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
    // a reply is a few sentences (cut to MAX_REPLY_WORDS after); the cap keeps a runaway answer from
    // costing more. It counts the model's thinking too: at 600 a two-plan question ran out before it
    // answered (2026-12-17), so 1000
    max_tokens: 1000,
    // a short answer from a fixed list of facts: low effort keeps it quick
    output_config: { effort: "low" },
    // the instructions and facts are the same for every visitor, so they are cached
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages,
  });
  await noteClaude("site-ask", response);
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
    const facts = karmanFacts(new Date(), await everyoneHas("tutor"));
    const system = buildSiteAskPrompt(facts);
    const reply = await ask(system, buildMessages(body));
    if (!reply) return null;
    // no talk of the facts behind it, and never longer than the house rule (cut at a full sentence)
    const text = fitReply(dropMetaTalk(plainReply(reply)));
    if (!text) return null;
    // a price the facts do not give never reaches a visitor: they are pointed to a person instead
    if (!onlyKnownPrices(text, facts)) {
      console.error("[site-ask] reply named a price the facts do not give");
      return null;
    }
    // nor points, a percentage or free sessions it was not given, a discount, or a deal it agreed to
    if (promisesTooMuch(text, system)) {
      console.error("[site-ask] reply promised what the facts do not give");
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
