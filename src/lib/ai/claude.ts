import "server-only";
/*
 * One try at Claude, for ask-json.ts: the tutor and "Try one like it" (host.ts). Claude holds its answer to the
 * form itself. It is streamed, so a long think never meets a timeout, and read whole at the end. When Claude's
 * own safety check stops a harmless question by mistake (a biology passage, say), Anthropic answers it with an
 * earlier model in the same call; for Haiku it has no earlier model to offer.
 */
import type Anthropic from "@anthropic-ai/sdk";
import {
  DECLINED,
  KEY_REFUSED,
  NO_MONEY,
  type AiCall,
  type AiMessage,
  type Tried,
} from "./ask-json";
import type { AiHost } from "./host";
import { claudeTokens } from "./spend";

/** Claude's library is large and most requests never ask Claude, so it is loaded with the first ask. */
const library = async () => {
  const [{ default: Client }, { betaZodOutputFormat }] = await Promise.all([
    import("@anthropic-ai/sdk"),
    import("@anthropic-ai/sdk/helpers/beta/zod"),
  ]);
  return { Client, betaZodOutputFormat };
};

/** A picture by its address, or one sent along with the words. */
const sourceOf = (url: string) => {
  const sent = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.+)$/.exec(url);
  return sent
    ? {
        type: "base64" as const,
        media_type: sent[1] as "image/png" | "image/jpeg" | "image/gif" | "image/webp",
        data: sent[2],
      }
    : { type: "url" as const, url };
};

const partsOf = (content: AiMessage["content"]): string | Anthropic.Beta.BetaContentBlockParam[] =>
  typeof content === "string"
    ? content
    : content.map((p) =>
        p.type === "text"
          ? { type: "text" as const, text: p.text }
          : { type: "image" as const, source: sourceOf(p.image_url.url) }
      );

/** The rules and the question are kept for the next call; what follows them is this student's alone. */
const KEPT_BLOCKS = 2;

export async function askClaude(
  host: Extract<AiHost, { kind: "claude" }>,
  ask: AiCall,
  signal: AbortSignal,
  call: typeof fetch
): Promise<Tried> {
  const { Client, betaZodOutputFormat } = await library();
  // the form alone: with its reader the library throws at an answer cut short, and its cost would be lost
  const form = ask.schema && betaZodOutputFormat(ask.schema);
  const client = new Client({ apiKey: host.key, maxRetries: 0, fetch: call });
  try {
    const reply = await client.beta.messages
      .stream(
        {
          model: host.model,
          max_tokens: ask.maxTokens ?? 4000,
          ...(host.model.startsWith("claude-haiku-")
            ? {}
            : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
          // Sonnet and Opus always think, and turn down a call that says not to: low is their least
          ...(ask.effort === "none" && host.model.startsWith("claude-haiku-")
            ? { thinking: { type: "disabled" as const } }
            : {}),
          output_config: {
            effort: ask.effort === "high" || ask.effort === "max" ? "high" : "low",
            ...(form ? { format: { type: form.type, schema: form.schema } } : {}),
          },
          system: ask.system.map((text, i) => ({
            type: "text" as const,
            text,
            ...(i < KEPT_BLOCKS ? { cache_control: { type: "ephemeral" as const } } : {}),
          })),
          messages: ask.messages.map((m) => ({ role: m.role, content: partsOf(m.content) })),
        },
        { signal }
      )
      .finalMessage();
    const spent = { tokens: claudeTokens(reply.usage), model: reply.model };
    const stop: string | null = reply.stop_reason;
    if (stop === "refusal") return { ...spent, why: DECLINED, again: false };
    if (stop !== "end_turn")
      return { ...spent, why: `stopped: ${stop}`, again: stop === "schema_enforcement_failed" };
    return {
      ...spent,
      text: reply.content.map((b) => (b.type === "text" ? b.text : "")).join(""),
    };
  } catch (error) {
    if (error instanceof Client.APIUserAbortError) return { why: "too slow", again: false };
    if (error instanceof Client.RateLimitError) return { why: "rate limited", again: true };
    if (error instanceof Client.AuthenticationError) return { why: KEY_REFUSED, again: false };
    if (error instanceof Client.APIConnectionError) return { why: "no connection", again: true };
    if (error instanceof Client.PermissionDeniedError) return { why: KEY_REFUSED, again: false };
    if (
      error instanceof Client.APIError &&
      (error.status === 402 || error.type === "billing_error")
    )
      return { why: NO_MONEY, again: false };
    if (error instanceof Client.APIError)
      return { why: `status ${error.status}`, again: (error.status ?? 500) >= 500 };
    // whatever the library says of the answer may quote it, so only its kind is told
    return { why: "an answer that could not be read", again: true };
  }
}
