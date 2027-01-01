import "server-only";
/*
 * The two calls to Cloudflare's speech models, through the Worker's own `AI` binding (wrangler.toml), so
 * there is no key to hold. Outside a Worker there is no binding and so no voice. Neither ever throws, and
 * nothing said is logged.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { HEAR_MODEL, SAY_MODEL } from "./models";
import { SPEAKER } from "./settings";

type Ai = { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };

export interface Speech {
  hear(wav: Uint8Array): Promise<string | null>;
  say(text: string): Promise<ReadableStream | null>;
}

async function binding(): Promise<Ai | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    const found = (ctx?.env as Record<string, unknown> | undefined)?.AI as Ai | undefined;
    return typeof found?.run === "function" ? found : null;
  } catch {
    return null;
  }
}

const failed = (what: string, error: unknown) => {
  console.error(`[voice] ${what} failed:`, error instanceof Error ? error.name : "unknown");
  return null;
};

export const speech: Speech = {
  async hear(wav) {
    try {
      const ai = await binding();
      if (!ai) return null;
      const out = (await ai.run(HEAR_MODEL, {
        audio: Buffer.from(wav).toString("base64"),
        language: "en",
        vad_filter: true,
        initial_prompt: "A student talks about an SAT question.",
      })) as { text?: unknown } | null;
      return typeof out?.text === "string" ? out.text.trim() : null;
    } catch (error) {
      return failed("hearing", error);
    }
  },
  async say(text) {
    try {
      const ai = await binding();
      if (!ai) return null;
      const out = await ai.run(SAY_MODEL, { text, speaker: SPEAKER, encoding: "mp3" });
      return out instanceof ReadableStream ? out : null;
    } catch (error) {
      return failed("speaking", error);
    }
  },
};
