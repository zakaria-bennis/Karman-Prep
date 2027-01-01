/*
 * The one place that says which company, which model and which key Karman's own AI uses. The tutor and "Try one
 * like it" are asked of Claude Sonnet, every other part of DeepSeek (founder, 2026-12-31: on 72 real questions
 * DeepSeek taught four or five of them wrong, Sonnet none). No setting is needed for that. One can change it:
 *   AI_MODEL_<PART>         one part alone: AI_MODEL_TUTOR, AI_MODEL_REMIX, AI_MODEL_MESSAGE_CHECK
 *   AI_MODEL                every part but the two on Claude (deepseek-flash when empty). Those two move only by
 *                           a setting of their own, so that moving the rest never moves them by accident.
 *   AI_EFFORT_<PART>        how long that part alone thinks: none, low, high or max (its own choice in the code
 *                           when empty). Claude takes high for max, and Sonnet and Opus take low for none.
 *   ANTHROPIC_API_KEY       the key for Claude, asked for every model whose name begins with "claude-"
 *   DEEPSEEK_API_KEY        the key for DeepSeek
 *   AI_API_URL, AI_API_KEY  another host that speaks the same chat format, and its key
 * With no key for its model a part is off. It is never asked of the other company in its place. Pure.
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
/** What teaches a student, where a wrong answer does the most harm. */
const OWN_MODEL: Partial<Record<AiJob, string>> = {
  tutor: "claude-sonnet-5-6",
  remix: "claude-sonnet-5-6",
};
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
  env[`AI_MODEL_${named(job)}`]?.trim() || OWN_MODEL[job] || env.AI_MODEL?.trim() || MODEL;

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
