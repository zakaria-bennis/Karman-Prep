/*
 * When the remix is on, and how many a student may have in a day. Off until the founder turns it on, since
 * every new one costs money (docs in the pull request: about 10 to 25 cents each).
 */
import { z } from "zod";
import type { PlanId } from "@/lib/plans/catalog";

export const remixOn = (env: Record<string, string | undefined>): boolean =>
  env.QUESTION_REMIX === "on" && !!env.ANTHROPIC_API_KEY?.trim();

/** New ones a day, a first guess until the founder says: the plans with the full ask bar, and the rest. */
const FULL = 10;
const FREE = 1;
const HAS_FULL: ReadonlySet<PlanId> = new Set(["pro", "cohort", "private-10", "private-20"]);
export const dailyRemixes = (plan: PlanId): number => (HAS_FULL.has(plan) ? FULL : FREE);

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
