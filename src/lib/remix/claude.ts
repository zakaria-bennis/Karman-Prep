import "server-only";
/*
 * The one place the remix calls Claude. Server only: the API key never reaches a browser. The writer and
 * its readers are Claude Opus: a question with a wrong key does more harm than a cent saved. Tests and
 * scripts/remix/try.ts pass their own `ask`, so neither calls the API.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { blindSolve, remixDraft, sideBySide } from "./draft";
import type { RemixAsk, Seen } from "./make";
import { noteClaude, withinCap } from "@/lib/ai/ledger";
import { JUDGE, SOLVER } from "./prompt";

export const REMIX_MODEL = "claude-opus-5-6";

let client: Anthropic | null = null;

async function call<S extends z.ZodType>(
  schema: S,
  system: string,
  effort: "medium" | "high",
  seen: Seen
): Promise<z.infer<S> | null> {
  if (!(await withinCap())) return null;
  client ??= new Anthropic({ timeout: 180_000, maxRetries: 1 });
  // the form alone: with its reader the library throws at an answer cut short, and its cost would be lost
  const format = zodOutputFormat(schema);
  try {
    // streamed, so a long think never meets a timeout; the whole message is read at the end
    const message = await client.messages
      .stream({
        model: REMIX_MODEL,
        max_tokens: 32_000,
        thinking: { type: "adaptive" },
        output_config: { effort, format: { type: format.type, schema: format.schema } },
        // the instructions are the same for every remix, so they are cached
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: [
          {
            role: "user",
            content: [
              ...(seen.picture
                ? [{ type: "image" as const, source: { type: "url" as const, url: seen.picture } }]
                : []),
              { type: "text" as const, text: seen.text },
            ],
          },
        ],
      })
      .finalMessage();
    await noteClaude("remix", message);
    if (message.stop_reason !== "end_turn") {
      console.error("[remix] no answer:", message.stop_reason);
      return null;
    }
    const text = message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const parsed = schema.safeParse(JSON.parse(text));
    if (!parsed.success) console.error("[remix] an answer did not fit its form");
    return parsed.success ? parsed.data : null;
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) console.error("[remix] rate limited");
    else if (error instanceof Anthropic.AuthenticationError)
      console.error("[remix] API key refused");
    else if (error instanceof Anthropic.APIError)
      console.error(`[remix] API error ${error.status}:`, error.message);
    else console.error("[remix] call failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

export const askClaude: RemixAsk = {
  write: (seen, system) => call(remixDraft, system, "high", seen),
  solve: (seen) => call(blindSolve, SOLVER, "medium", seen),
  judge: (seen) => call(sideBySide, JUDGE, "medium", seen),
};
