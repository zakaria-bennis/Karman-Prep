import "server-only";
/*
 * The remix written, solved blind and judged by Karman's own AI (src/lib/ai) in place of Claude Opus
 * (claude.ts): the same instructions, forms and checks, at a small part of the price. Chosen by
 * QUESTION_REMIX_WRITER=karman (settings.ts).
 */
import { z } from "zod";
import { askJson, type Effort } from "@/lib/ai/ask-json";
import { blindSolve, remixDraft, sideBySide } from "./draft";
import type { RemixAsk, Seen } from "./make";
import { JUDGE, SOLVER } from "./prompt";

const call = <S extends z.ZodType>(
  name: string,
  schema: S,
  system: string,
  effort: Effort,
  seen: Seen
) =>
  askJson({
    name: `remix ${name}`,
    schema,
    shape: `JSON Schema: ${JSON.stringify(z.toJSONSchema(schema))}`,
    system,
    messages: [
      {
        role: "user",
        content: seen.picture
          ? [
              { type: "image_url", image_url: { url: seen.picture } },
              { type: "text", text: seen.text },
            ]
          : seen.text,
      },
    ],
    effort,
    maxTokens: 32_000,
    timeoutMs: 180_000,
  });

export const askKarman: RemixAsk = {
  // writing one and solving it need real thinking; low is for explaining an answer already known
  write: (seen, system) => call("writer", remixDraft, system, "high", seen),
  solve: (seen) => call("solver", blindSolve, SOLVER, "high", seen),
  judge: (seen) => call("judge", sideBySide, JUDGE, "high", seen),
};
