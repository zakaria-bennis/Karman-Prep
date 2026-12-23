/*
 * Where Karman's own AI runs (founder, 2026-12-22: DeepSeek V4.1 Flash on low thinking, easy to change).
 * The tutor, what it remembers and what it reads in a session's transcript all go through one address, set
 * by three variables, so another host of the same model, or another model, needs no code:
 *   AI_API_KEY   the key; without it everything here is off
 *   AI_API_URL   the host (DeepSeek's own when empty); anything that speaks the OpenAI chat format
 *   AI_MODEL     the model's name on that host
 * The after-hours chat, the FAQ and moderation stay on Claude Haiku, which costs less still. Pure.
 */
export interface AiHost {
  url: string;
  key: string;
  model: string;
}

type Env = Record<string, string | undefined>;

const DEEPSEEK = "https://api.deepseek.com";
/** V4.1 Flash, by DeepSeek's own name for it. */
const FLASH = "deepseek-flash";

export function aiHost(env: Env): AiHost | null {
  const key = env.AI_API_KEY?.trim();
  if (!key) return null;
  return {
    url: (env.AI_API_URL?.trim() || DEEPSEEK).replace(/\/+$/, ""),
    key,
    model: env.AI_MODEL?.trim() || FLASH,
  };
}

export const aiReady = (env: Env): boolean => aiHost(env) !== null;
