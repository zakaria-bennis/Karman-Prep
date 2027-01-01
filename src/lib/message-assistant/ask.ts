import "server-only";
/*
 * The one place the message assistant calls Karman's AI (src/lib/ai). The family's and the team's names leave
 * as labels. Server only. Tests pass a fake AssistantClient instead, so no test calls the API.
 */
import { askJson } from "@/lib/ai/ask-json";
import { modelFor } from "@/lib/ai/host";
import type { Cast } from "@/lib/ai/names";
import {
  OUTPUT_SHAPE,
  SYSTEM_PROMPT,
  assistantOutput,
  buildAssistantPrompt,
  type AssistantInput,
  type AssistantOutput,
} from "./model";

export interface AssistantClient {
  /** Reads one conversation. Null when the model declined or the answer didn't fit the form. */
  read(input: AssistantInput): Promise<{ output: AssistantOutput; model: string } | null>;
}

/** Everyone named around the conversation: the student, the parent, and the team (T1 is the sender). */
export function castOf(input: AssistantInput): Cast {
  const team = [
    input.senderFirstName,
    ...input.thread.filter((m) => m.from !== "parent").map((m) => m.authorName),
    ...input.upcoming.map((s) => s.with),
  ].flatMap((n) => (n?.trim() ? [n.trim()] : []));
  // each part of a full name ("Dana Reyes") is a name too
  const parts = [...new Set(team.flatMap((n) => n.split(/\s+/)))].filter(
    (n) => !/^(?:karman|prep|the|team)$/i.test(n)
  );
  return {
    S1: [input.studentFirstName, input.lastNames?.student],
    P1: [input.parentFirstName, input.lastNames?.parent],
    ...Object.fromEntries(parts.map((n, i) => [`T${i + 1}`, [n]])),
  };
}

export function karmanAssistant(): AssistantClient {
  return {
    async read(input) {
      const output = await askJson({
        job: "message-drafts",
        schema: assistantOutput,
        shape: OUTPUT_SHAPE,
        system: [SYSTEM_PROMPT],
        messages: [{ role: "user", content: buildAssistantPrompt(input) }],
        names: castOf(input),
        effort: "high",
        maxTokens: 16_000,
        timeoutMs: 120_000,
        tryMs: 90_000,
      });
      return output && { output, model: modelFor(process.env, "message-drafts") };
    },
  };
}
