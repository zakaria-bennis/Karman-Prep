import "server-only";
/*
 * The one call to Karman's own AI (host.ts says which company and model). Server only: a key never reaches a
 * browser. Names, schools and contact details are taken out of what people wrote before it is sent, and the
 * names are put back in the answer (names.ts). It is asked at most twice, never throws, writes nothing a
 * person said to the logs, stops at the day's spending cap, and adds what it cost to the day's record
 * (ledger.ts). Tests pass their own `fetch`, so none of them calls an API.
 */
import type { z } from "zod";
import { askClaude } from "./claude";
import { aiHost, effortFor, type AiHost, type AiJob, type Effort } from "./host";
import { later } from "./later";
import { noteSpend, withinCap } from "./ledger";
import { coverOf, LABELS_SAY, type Cast, type Cover } from "./names";
import { openAiTokens, PAST_CAP, type OpenAiUsage, type Tokens } from "./spend";

/** Words, or words with a picture. */
export type AiPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type AiMessage = { role: "user" | "assistant"; content: string | AiPart[] };
export type { Effort };

interface Asked {
  job: AiJob;
  /** What is the same for the most calls comes first, so the host's cache can hold it: the rules, then
   *  the question, then the student. Our own words: nothing is taken out of them. */
  system: readonly string[];
  messages: readonly AiMessage[];
  /** Whose names may be in the messages. They leave as labels, and come back in the answer. */
  names?: Cast;
  /** Low when not said. A setting for the part comes first (host.ts). */
  effort?: Effort;
  /** Room for the thinking and the answer together. */
  maxTokens?: number;
  /** The longest it may all take, a second try included. */
  timeoutMs?: number;
  /** The longest one try may take, so a second can follow a host that hangs. */
  tryMs?: number;
}
export interface AiAsk<S extends z.ZodType> extends Asked {
  schema: S;
  /** The answer's shape, shown to a model that is not held to the form by its host. */
  shape: string;
}
/** What one try sends. With no schema the answer is plain words. */
export type AiCall = Asked & { schema?: z.ZodType; shape?: string };

/** One try: the words it wrote, or why there are none and whether asking again could help. */
export type Tried = { tokens?: Tokens; model?: string } & (
  | { text: string }
  | { why: string; again: boolean }
);
/** "declined": the model would not look at what it was shown. "off": no key, or one that is
 *  refused or has no money left. "cap": the day's spending. */
export type Answer<T> =
  | { ok: true; said: T }
  | { ok: false; why: "declined" | "off" | "cap" | "none" };

type Reply = {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
  usage?: OpenAiUsage;
};

/** Worth one more try: the host was busy or broke off. */
const BUSY = new Set([408, 429, 500, 502, 503, 504]);
const BROKE_OFF = new Set(["insufficient_system_resource", "aborted"]);
export const DECLINED = "declined";
/** Trying again helps nobody until the founder has looked: to a student it is the same as no key. */
export const KEY_REFUSED = "API key refused";
export const NO_MONEY = "no money left with the AI company";
const SHUT: readonly string[] = [KEY_REFUSED, NO_MONEY];
const PAUSE_MS = 400;

/** Without the marks some models put around their JSON. */
const bare = (text: string) =>
  text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

/** The form, said once more after the student's words, whatever those say. Answered in plain sentences, a call
 *  in JSON mode comes back as nothing but spaces (DeepSeek's JSON guide): 22 of 72 questions to the tutor did
 *  without this line, and none with it. It is only sent: never kept, never shown. */
const AS_JSON = "(Answer with the one JSON object described above.)";
const reminded = (messages: readonly AiMessage[]): readonly AiMessage[] =>
  messages.map((m, i) =>
    i < messages.length - 1
      ? m
      : {
          role: m.role,
          content:
            typeof m.content === "string"
              ? `${m.content}\n\n${AS_JSON}`
              : [...m.content, { type: "text", text: AS_JSON }],
        }
  );

async function askOpenAi(
  host: Extract<AiHost, { kind: "openai" }>,
  ask: AiCall,
  signal: AbortSignal,
  call: typeof fetch
): Promise<Tried> {
  const effort = ask.effort ?? "low";
  const form = ask.schema
    ? `\n\nAnswer with one JSON object and nothing else, in this shape:\n${ask.shape}`
    : "";
  const res = await call(`${host.url}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${host.key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: host.model,
      messages: [
        { role: "system", content: `${ask.system.join("\n\n")}${form}` },
        ...(ask.schema ? reminded(ask.messages) : ask.messages),
      ],
      ...(ask.schema ? { response_format: { type: "json_object" } } : {}),
      reasoning_effort: effort,
      // with no thinking, the same message is to be judged the same way each time
      ...(effort === "none" ? { temperature: 0 } : {}),
      max_tokens: ask.maxTokens ?? 4000,
    }),
    signal,
  });
  if (res.status === 401 || res.status === 403) return { why: KEY_REFUSED, again: false };
  if (res.status === 402) return { why: NO_MONEY, again: false };
  if (!res.ok) return { why: `status ${res.status}`, again: BUSY.has(res.status) };
  const reply = (await res.json()) as Reply;
  const tokens = openAiTokens(reply.usage);
  const choice = reply.choices?.[0];
  const stop = choice?.finish_reason;
  if (stop === "content_filter") return { tokens, why: DECLINED, again: false };
  if (stop && stop !== "stop")
    return { tokens, why: `stopped: ${stop}`, again: BROKE_OFF.has(stop) };
  return { tokens, text: choice?.message?.content ?? "" };
}

/** One try at whichever company it is, counted nowhere: for the call below, and for the paid tests in
 *  scripts/ai, which keep their own count. */
export const oneTry = (
  host: AiHost,
  asked: AiCall,
  signal: AbortSignal,
  call: typeof fetch = fetch
): Promise<Tried> => {
  const ask = { ...asked, effort: effortFor(process.env, asked.job) ?? asked.effort };
  return host.kind === "claude"
    ? askClaude(host, ask, signal, call)
    : askOpenAi(host, ask, signal, call);
};

/** What is sent, with nobody named in it, and the way to put the names back. */
export function covered(asked: AiCall): { sent: AiCall; cover: Cover } {
  const cover = coverOf(asked.names);
  const messages = asked.messages.map(
    (m): AiMessage => ({
      role: m.role,
      content:
        typeof m.content === "string"
          ? cover.hide(m.content)
          : m.content.map((p) => (p.type === "text" ? { ...p, text: cover.hide(p.text) } : p)),
    })
  );
  const system = cover.used() ? [...asked.system, LABELS_SAY] : asked.system;
  return { sent: { ...asked, messages, system }, cover };
}

/** Reads what it wrote; a string says what is wrong with it. */
type Read<T> = (text: string) => { said: T } | string;

async function ask<T>(asked: AiCall, read: Read<T>, call: typeof fetch): Promise<Answer<T>> {
  const host = aiHost(process.env, asked.job);
  if (!host) return { ok: false, why: "off" };
  if (!PAST_CAP.has(asked.job) && !(await withinCap())) return { ok: false, why: "cap" };
  const { sent, cover } = covered(asked);
  const until = AbortSignal.timeout(asked.timeoutMs ?? 30_000);
  let why = "";
  for (let go = 1; go <= 2; go++) {
    const signal = asked.tryMs ? AbortSignal.any([until, AbortSignal.timeout(asked.tryMs)]) : until;
    let tried: Tried;
    try {
      tried = await oneTry(host, sent, signal, call);
    } catch {
      tried = { why: signal.aborted ? "too slow" : "no connection", again: true };
    }
    const found = "text" in tried ? read(tried.text) : tried.why;
    const good = typeof found !== "string";
    const cost = noteSpend(
      asked.job,
      tried.model ?? host.model,
      tried.tokens ?? { input: 0, output: 0 },
      // spaces alone are counted apart, so that they are seen if they come back
      "text" in tried && !tried.text.trim() ? "blank" : good
    );
    // a chat message is not held up while its cost is written down
    if (asked.job === "message-check") later(cost);
    else await cost;
    if (good) return { ok: true, said: cover.back(found.said) };
    why = until.aborted ? "too slow" : found;
    if (until.aborted || ("again" in tried && !tried.again)) break;
    if (go === 1) await new Promise((done) => setTimeout(done, PAUSE_MS));
  }
  console.error(`[ai] ${asked.job}: ${why}`);
  return { ok: false, why: why === DECLINED ? "declined" : SHUT.includes(why) ? "off" : "none" };
}

/** What it wrote, if it holds the form; else what is wrong with it. */
export function formed<S extends z.ZodType>(
  written: string,
  schema: S
): { said: z.infer<S> } | string {
  const text = bare(written);
  if (!text) return "an empty answer";
  try {
    const parsed = schema.safeParse(JSON.parse(text));
    return parsed.success ? { said: parsed.data } : "an answer that did not fit its form";
  } catch {
    // the error itself quotes what was written, which may be the student's own words
    return "an answer that is not JSON";
  }
}

/** One JSON object, checked against its form, or why there is none. */
export const askForm = <S extends z.ZodType>(
  asked: AiAsk<S>,
  call: typeof fetch = fetch
): Promise<Answer<z.infer<S>>> => ask(asked, (written) => formed(written, asked.schema), call);

/** The same, for a part that only needs the answer or nothing. */
export async function askJson<S extends z.ZodType>(
  asked: AiAsk<S>,
  call: typeof fetch = fetch
): Promise<z.infer<S> | null> {
  const answer = await askForm(asked, call);
  return answer.ok ? answer.said : null;
}

/** Plain words, or null when none could be had. */
export async function askText(asked: Asked, call: typeof fetch = fetch): Promise<string | null> {
  const answer = await ask(
    asked,
    (written) => (written.trim() ? { said: written.trim() } : "an empty answer"),
    call
  );
  return answer.ok ? answer.said : null;
}
