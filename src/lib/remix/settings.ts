/*
 * How many remixes a student may have in a day. Karman's own AI (src/lib/ai) writes each one, solves it blind
 * and judges it, which costs an estimated 5 to 13 cents. Before students have them it waits for a trial on
 * real questions: a wrong key does more harm than the money saved.
 */
import { z } from "zod";
import { aiReady, modelFor } from "@/lib/ai/host";
import type { PlanId } from "@/lib/plans/catalog";

/** There is a key for whoever writes them. Whether it is on is the founder's switch (src/lib/ai/switches.ts). */
export const remixReady = (env: Record<string, string | undefined>): boolean =>
  aiReady(env, "remix");

/** New ones a day, a first guess until the founder says: the plans with the full ask bar, and the rest. */
const FULL = 10;
const FREE = 1;
const HAS_FULL: ReadonlySet<PlanId> = new Set(["pro", "cohort", "private-10", "private-20"]);
export const dailyRemixes = (plan: PlanId): number => (HAS_FULL.has(plan) ? FULL : FREE);
/** One that could not be written costs money too, and is not counted as one of theirs: this many a day. */
export const FAILED_MOST = 3;

/** New ones a day for all students together, so a busy day has a known top price: about $25 whoever writes.
 *  QUESTION_REMIX_MOST changes it. */
const EVERYONE = { claude: 200, deepseek: 800 };
export const remixesForEveryone = (env: Record<string, string | undefined>): number => {
  const said = Number(env.QUESTION_REMIX_MOST);
  return env.QUESTION_REMIX_MOST?.trim() && Number.isInteger(said) && said >= 0
    ? said
    : modelFor(env, "remix").startsWith("claude-")
      ? EVERYONE.claude
      : EVERYONE.deepseek;
};

/** Writing one takes a minute or two. One still "making" after this was cut off, and is asked for afresh. */
export const MAKING_MS = 10 * 60_000;

export const remixInput = z
  .object({ runId: z.string().uuid(), questionId: z.string().uuid() })
  .strict();
export type RemixInput = z.infer<typeof remixInput>;

export const remixAnswerInput = z
  .object({ remixId: z.string().uuid(), answer: z.string().trim().min(1).max(20) })
  .strict();
export const remixProblemInput = z
  .object({ remixId: z.string().uuid(), problem: z.string().trim().min(1).max(500) })
  .strict();

/** What POST /api/play/remix answers: the remix to open, or why there is none. */
export type RemixReply =
  | { state: "ready"; remixId: string }
  | { state: "making" | "off" | "closed" | "limit" | "error" };
