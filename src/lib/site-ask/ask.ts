import "server-only";
/*
 * The one place the home page's question bar calls Karman's AI (src/lib/ai). Server only. Tests pass a fake
 * `ask`, so no test calls the API.
 */
import { askText, type AiMessage } from "@/lib/ai/ask-json";
import { everyoneHas } from "@/lib/ai/switches";
import { karmanFacts } from "@/lib/chat-assistant/facts";
import {
  buildMessages,
  buildSiteAskPrompt,
  dropMetaTalk,
  fitReply,
  onlyKnownPrices,
  plainReply,
  promisesTooMuch,
  type AskBody,
} from "./model";

export type AskSite = (system: string, messages: AiMessage[]) => Promise<string | null>;

const askKarman: AskSite = (system, messages) =>
  askText({
    job: "site-ask",
    // the instructions and facts are the same for every visitor, so they are cached
    system: [system],
    messages,
    // a short answer from a fixed list of facts: low effort keeps it quick
    effort: "low",
    // it counts the thinking too; the reply itself is cut to MAX_REPLY_WORDS after
    maxTokens: 3000,
    timeoutMs: 45_000,
    tryMs: 25_000,
  });

/** Answers one visitor question, or null when no answer could be had. It never throws. */
export async function answerVisitor(
  body: AskBody,
  ask: AskSite = askKarman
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
    console.error("[site-ask] call failed:", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
