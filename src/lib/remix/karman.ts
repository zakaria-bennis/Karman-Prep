import "server-only";
/*
 * The remix written, solved blind and judged by Karman's own AI (src/lib/ai). Only questions of ours are sent,
 * and nothing about a student but how hard it should be and the mistake it is for. Tests and
 * scripts/remix/try.ts pass their own `ask`, so neither calls the API.
 */
import { z } from "zod";
import { askJson, type Effort } from "@/lib/ai/ask-json";
import { blindSolve, remixDraft, sideBySide } from "./draft";
import type { RemixAsk, Seen } from "./make";
import { JUDGE, SOLVER } from "./prompt";

const call = <S extends z.ZodType>(schema: S, system: string, effort: Effort, seen: Seen) =>
  askJson({
    job: "remix",
    schema,
    shape: `JSON Schema: ${JSON.stringify(z.toJSONSchema(schema))}`,
    system: [system],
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
  write: (seen, system) => call(remixDraft, system, "high", seen),
  solve: (seen) => call(blindSolve, SOLVER, "high", seen),
  judge: (seen) => call(sideBySide, JUDGE, "high", seen),
};
