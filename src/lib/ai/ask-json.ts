import "server-only";
/*
 * The one call to Karman's own AI (host.ts). Server only: the key never reaches a browser. It asks for one
 * JSON object, checks it against its form, and answers null when none could be had. It never throws, and it
 * writes nothing a student said to the logs. Tests pass their own `fetch`, so none of them calls the API.
 */
import type { z } from "zod";
import { aiHost } from "./host";

/** Words, or words with a picture. */
export type AiPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type AiMessage = { role: "user" | "assistant"; content: string | AiPart[] };
/** How long it may think first. The founder's choice is low. */
export type Effort = "none" | "low" | "high";

export interface AiAsk<S extends z.ZodType> {
  /** For the log: "tutor". */
  name: string;
  schema: S;
  /** The answer's shape, shown to the model: the host needs an example to answer in JSON. */
  shape: string;
  /** What is the same from one call to the next comes first, so the host's cache can hold it. */
  system: string;
  messages: readonly AiMessage[];
  effort?: Effort;
  /** Room for the thinking and the answer together. */
  maxTokens?: number;
  timeoutMs?: number;
}

type Reply = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
};

/** Worth one more try: the host was busy, or answered with nothing. */
const AGAIN = new Set([429, 500, 502, 503]);

const bare = (text: string) =>
  text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

export async function askJson<S extends z.ZodType>(
  ask: AiAsk<S>,
  call: typeof fetch = fetch
): Promise<z.infer<S> | null> {
  const host = aiHost(process.env);
  if (!host) return null;
  const body = JSON.stringify({
    model: host.model,
    messages: [
      {
        role: "system",
        content: `${ask.system}\n\nAnswer with one JSON object and nothing else, in this shape:\n${ask.shape}`,
      },
      ...ask.messages,
    ],
    response_format: { type: "json_object" },
    reasoning_effort: ask.effort ?? "low",
    max_tokens: ask.maxTokens ?? 4000,
  });
  const until = AbortSignal.timeout(ask.timeoutMs ?? 30_000);
  let why = "";
  for (let go = 1; go <= 2; go++) {
    try {
      const res = await call(`${host.url}/chat/completions`, {
        method: "POST",
        headers: { authorization: `Bearer ${host.key}`, "content-type": "application/json" },
        body,
        signal: until,
      });
      if (!res.ok) {
        why = `status ${res.status}`;
        if (AGAIN.has(res.status)) continue;
        break;
      }
      const choice = ((await res.json()) as Reply).choices?.[0];
      if (choice?.finish_reason && choice.finish_reason !== "stop") {
        why = `stopped: ${choice.finish_reason}`;
        break;
      }
      // the host may answer with blanks when the model strayed from JSON
      const text = bare(choice?.message?.content ?? "");
      if (!text) {
        why = "an empty answer";
        continue;
      }
      const parsed = ask.schema.safeParse(JSON.parse(text));
      if (parsed.success) return parsed.data;
      why = "an answer that did not fit its form";
    } catch (error) {
      if (until.aborted) {
        why = "too slow";
        break;
      }
      // a JSON error quotes what was written, which may be the student's own words
      why = error instanceof SyntaxError ? "an answer that is not JSON" : "no connection";
    }
  }
  console.error(`[ai] ${ask.name}: ${why}`);
  return null;
}
