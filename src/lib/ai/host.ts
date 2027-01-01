/*
 * The one place that says which company, which model and which key Karman's own AI uses. DeepSeek for every
 * part (founder, 2026-12-31), and a setting can change it with no code:
 *   AI_MODEL                the model for every part (deepseek-flash when empty)
 *   AI_MODEL_<PART>         one part alone: AI_MODEL_TUTOR, AI_MODEL_MESSAGE_CHECK, AI_MODEL_AFTER_HOURS
 *   AI_EFFORT_<PART>        how long that part alone thinks: none, low, high or max (its own choice in the code
 *                           when empty). Claude takes high for max.
 *   DEEPSEEK_API_KEY        the key for DeepSeek
 *   AI_API_URL, AI_API_KEY  another host that speaks the same chat format, and its key
 * A name that begins with "claude-" is asked of Claude with ANTHROPIC_API_KEY. Nothing uses it: it is the way
 * back, for every part or for one, by a setting, if DeepSeek fails or answers badly. With no key for its model, a
 * part is off. Pure.
 */
export const AI_JOBS = [
  "tutor", // the tutor under a question, typed or spoken
  "work", // the reader of a student's handwriting
  "remix", // "Try one like it"
  "session", // the reader of session transcripts
  "status", // the summary of a status to parents
  "homework", // the homework picks after a session
  "recap", // the recap drafted from a recorded session
  "message-check", // the check on every chat message
  "after-hours", // the chat's assistant at night
  "site-ask", // the question bar on the website
  "contact", // the sorter of the Contact page's messages
  "message-drafts", // the team's reader of family messages
  "score-report", // the reader of a score report
] as const;
export type AiJob = (typeof AI_JOBS)[number];
export type AiHost =
  | { kind: "claude"; key: string; model: string }
  | { kind: "openai"; url: string; key: string; model: string };

type Env = Record<string, string | undefined>;

export const MODEL = "deepseek-flash";
const DEEPSEEK = "https://api.deepseek.com";

/** How long it may think first. "none" answers at once. */
export const EFFORTS = ["none", "low", "high", "max"] as const;
export type Effort = (typeof EFFORTS)[number];

const named = (job: AiJob) => job.toUpperCase().replaceAll("-", "_");

/** The effort set for one part, or null when none is, or when it is no word we know. */
export function effortFor(env: Env, job: AiJob): Effort | null {
  const said = env[`AI_EFFORT_${named(job)}`]?.trim().toLowerCase();
  return EFFORTS.find((e) => e === said) ?? null;
}

export const modelFor = (env: Env, job: AiJob): string =>
  env[`AI_MODEL_${named(job)}`]?.trim() || env.AI_MODEL?.trim() || MODEL;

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
