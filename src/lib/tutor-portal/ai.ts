// The tutor portal's one call to a model, on the server only. Used for the status's summary (./status-ai.ts)
// and for choosing homework among the real candidates. With no ANTHROPIC_API_KEY it
// answers null at once and costs nothing (the same key the score report reader uses,
// src/lib/score-reports/check.ts). Never throws.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { noteClaude, withinCap } from "@/lib/ai/ledger";

/** The model the score report reader uses; the same key pays for both. */
const MODEL = "claude-opus-5-5";
/** How long each may take. Homework only reorders what the rules chose, so it is not waited for long. The
 *  screen waits longer than both together (src/app/tutor/_portal/ask-status.ts). */
const PATIENCE = {
  homework: { timeout: 20_000, maxRetries: 0 },
  status: { timeout: 60_000, maxRetries: 1 },
};

export async function askModel(input: {
  /** What it is for, in the day's record of costs. */
  job: "status" | "homework";
  system: string;
  user: string;
  /** Room for the thinking and the answer together. */
  maxTokens: number;
  effort?: "low" | "medium";
}): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY || !(await withinCap())) return null;
  try {
    const client = new Anthropic(PATIENCE[input.job]);
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: input.maxTokens,
      output_config: { effort: input.effort ?? "medium" },
      system: input.system,
      messages: [{ role: "user", content: input.user }],
    });
    await noteClaude(input.job, res);
    if (res.stop_reason !== "end_turn") return null;
    const out = res.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("")
      .trim();
    return out || null;
  } catch {
    return null;
  }
}
