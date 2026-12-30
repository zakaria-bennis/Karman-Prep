/*
 * Which model runs each part of Karman's own AI, and with which key. Claude Sonnet 5.6 first, DeepSeek V4.1
 * later (founder, 2026-12-24), so every part can be moved by a setting, one at a time, with no code:
 *   AI_MODEL           the model for all of them (claude-sonnet-5-6 when empty)
 *   AI_MODEL_TUTOR     the tutor under a question        }
 *   AI_MODEL_SESSION   the reader of session transcripts } one part alone
 *   AI_MODEL_REMIX     "Try one like it", when Karman's own AI writes it }
 *   AI_MODEL_WORK      the reader of a student's handwriting }
 *   AI_MODEL_CONTACT   the sorter of the Contact page's messages: Claude Haiku 5.5, and never AI_MODEL, since
 *                      picking one of four words needs no more, and strangers' messages stay with one company
 * A name that begins with "claude-" is asked of Claude, with ANTHROPIC_API_KEY. Any other name is asked of
 * DeepSeek with DEEPSEEK_API_KEY, or of another host that speaks the OpenAI chat format with AI_API_URL and
 * AI_API_KEY. With no key for its model, a part is off. The after-hours chat, the FAQ and moderation stay on
 * Claude Haiku, in their own files. Pure.
 */
export type AiJob = "tutor" | "session" | "remix" | "work" | "contact";
export type AiHost =
  | { kind: "claude"; key: string; model: string }
  | { kind: "openai"; url: string; key: string; model: string };

type Env = Record<string, string | undefined>;

export const SONNET = "claude-sonnet-5-6";
export const HAIKU = "claude-haiku-5-5";
const DEEPSEEK = "https://api.deepseek.com";

export const modelFor = (env: Env, job: AiJob): string =>
  env[`AI_MODEL_${job.toUpperCase()}`]?.trim() ||
  (job === "contact" ? HAIKU : env.AI_MODEL?.trim() || SONNET);

export function aiHost(env: Env, job: AiJob): AiHost | null {
  const model = modelFor(env, job);
  if (model.startsWith("claude-")) {
    const key = env.ANTHROPIC_API_KEY?.trim();
    return key ? { kind: "claude", key, model } : null;
  }
  const own = env.AI_API_URL?.trim().replace(/\/+$/, "");
  // DeepSeek's key is never sent to another host
  const key = env.AI_API_KEY?.trim() || (own ? "" : env.DEEPSEEK_API_KEY?.trim());
  return key ? { kind: "openai", url: own || DEEPSEEK, key, model } : null;
}

export const aiReady = (env: Env, job: AiJob): boolean => aiHost(env, job) !== null;
