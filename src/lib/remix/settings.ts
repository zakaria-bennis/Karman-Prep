/*
 * Who writes the remix, and how many a student may have in a day. Every new one costs money: about 10 to 25 cents each from Claude Opus, an estimated 5 to 13
 * from Claude Sonnet and 1 to 4 from DeepSeek (src/lib/ai runs those two). Opus writes them until QUESTION_REMIX_WRITER=karman, which waits for a
 * trial on real questions: a wrong key does more harm than the money saved. The checks are the same for both.
 */
import { z } from "zod";
import { aiReady, modelFor } from "@/lib/ai/host";
import type { PlanId } from "@/lib/plans/catalog";

export const byKarman = (env: Record<string, string | undefined>): boolean =>
  env.QUESTION_REMIX_WRITER === "karman";

/** There is a key for whoever writes them. Whether it is on is the founder's switch (src/lib/ai/switches.ts). */
export const remixReady = (env: Record<string, string | undefined>): boolean =>
  byKarman(env) ? aiReady(env, "remix") : !!env.ANTHROPIC_API_KEY?.trim();

/** New ones a day, a first guess until the founder says: the plans with the full ask bar, and the rest. */
const FULL = 10;
const FREE = 1;
const HAS_FULL: ReadonlySet<PlanId> = new Set(["pro", "cohort", "private-10", "private-20"]);
export const dailyRemixes = (plan: PlanId): number => (HAS_FULL.has(plan) ? FULL : FREE);
/** One that could not be written costs money too, and is not counted as one of theirs: this many a day. */
export const FAILED_MOST = 3;

/** New ones a day for all students together, so a busy day has a known top price: about $25 whoever writes.
 *  QUESTION_REMIX_MOST changes it. */
const EVERYONE = { opus: 100, sonnet: 200, deepseek: 800 };
export const remixesForEveryone = (env: Record<string, string | undefined>): number => {
  const said = Number(env.QUESTION_REMIX_MOST);
  return env.QUESTION_REMIX_MOST?.trim() && Number.isInteger(said) && said >= 0
    ? said
    : !byKarman(env)
      ? EVERYONE.opus
      : modelFor(env, "remix").startsWith("claude-")
        ? EVERYONE.sonnet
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
