import "server-only";
/*
 * The one call to Karman's own AI (host.ts says which model). Server only: a key never reaches a browser. It
 * asks for one JSON object, checks it against its form, and answers null when none could be had. It never
 * throws, writes nothing a student said to the logs, stops at the day's spending cap, and adds what it cost
 * to the day's record (ledger.ts). Tests pass their own `fetch`, so none of them calls an API.
 */
import type { z } from "zod";
import { askClaude } from "./claude";
import { aiHost, type AiHost, type AiJob } from "./host";
import { noteSpend, withinCap } from "./ledger";
import { openAiTokens, type OpenAiUsage, type Tokens } from "./spend";

/** Words, or words with a picture. */
export type AiPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type AiMessage = { role: "user" | "assistant"; content: string | AiPart[] };
/** How long it may think first. The founder's choice for the tutor is low. */
export type Effort = "low" | "high";

export interface AiAsk<S extends z.ZodType> {
  job: AiJob;
  schema: S;
  /** The answer's shape, shown to a model that is not held to the form by its host. */
  shape: string;
  /** What is the same for the most calls comes first, so the host's cache can hold it: the rules, then
   *  the question, then the student. */
  system: readonly string[];
  messages: readonly AiMessage[];
  effort?: Effort;
  /** Room for the thinking and the answer together. */
  maxTokens?: number;
  timeoutMs?: number;
}

/** One try: the words it wrote, or why there are none and whether asking again could help. */
export type Tried = { tokens?: Tokens; model?: string } & (
  | { text: string }
  | { why: string; again: boolean }
);

type Reply = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: OpenAiUsage;
};

/** Worth one more try: the host was busy. */
const BUSY = new Set([429, 500, 502, 503]);

const bare = (text: string) =>
  text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

async function askOpenAi<S extends z.ZodType>(
  host: Extract<AiHost, { kind: "openai" }>,
  ask: AiAsk<S>,
  signal: AbortSignal,
  call: typeof fetch
): Promise<Tried> {
  const res = await call(`${host.url}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${host.key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: host.model,
      messages: [
        {
          role: "system",
          content: `${ask.system.join("\n\n")}\n\nAnswer with one JSON object and nothing else, in this shape:\n${ask.shape}`,
        },
        ...ask.messages,
      ],
      response_format: { type: "json_object" },
      reasoning_effort: ask.effort ?? "low",
      max_tokens: ask.maxTokens ?? 4000,
    }),
    signal,
  });
  if (!res.ok) return { why: `status ${res.status}`, again: BUSY.has(res.status) };
  const reply = (await res.json()) as Reply;
  const tokens = openAiTokens(reply.usage);
  const choice = reply.choices?.[0];
  if (choice?.finish_reason && choice.finish_reason !== "stop")
    return { tokens, why: `stopped: ${choice.finish_reason}`, again: false };
  return { tokens, text: choice?.message?.content ?? "" };
}

export async function askJson<S extends z.ZodType>(
  ask: AiAsk<S>,
  call: typeof fetch = fetch
): Promise<z.infer<S> | null> {
  const host = aiHost(process.env, ask.job);
  if (!host || !(await withinCap())) return null;
  const until = AbortSignal.timeout(ask.timeoutMs ?? 30_000);
  let why = "";
  for (let go = 1; go <= 2; go++) {
    let tried: Tried;
    try {
      tried =
        host.kind === "claude"
          ? await askClaude(host, ask, until, call)
          : await askOpenAi(host, ask, until, call);
    } catch {
      tried = { why: "no connection", again: true };
    }
    let answer: z.infer<S> | null = null;
    if ("text" in tried) {
      // the host may answer with blanks, or stray from the form
      const text = bare(tried.text);
      try {
        const parsed = text ? ask.schema.safeParse(JSON.parse(text)) : null;
        if (parsed?.success) answer = parsed.data;
        else why = text ? "an answer that did not fit its form" : "an empty answer";
      } catch {
        // the error itself quotes what was written, which may be the student's own words
        why = "an answer that is not JSON";
      }
    } else why = tried.why;
    await noteSpend(
      ask.job,
      tried.model ?? host.model,
      tried.tokens ?? { input: 0, output: 0 },
      answer !== null
    );
    if (answer !== null) return answer;
    if (until.aborted) {
      why = "too slow";
      break;
    }
    if ("again" in tried && !tried.again) break;
  }
  console.error(`[ai] ${ask.job}: ${why}`);
  return null;
}
