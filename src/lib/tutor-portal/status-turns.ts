// What the AI does for a status: a tutor's turns with it in a day, and the homework it picks among the candidates.
import "server-only";
import { takeAsk } from "@/lib/question-ask/limit";
import { askModel } from "./ai";
import type { Pick } from "./homework-rec";
import { withoutTimes } from "./transcript";

/** Drafts the AI writes for one tutor in a day: a full day is ten sessions, each with a few tries. */
const DRAFTS_A_DAY = 40;

/** Takes one of the tutor's drafts for today. "limit": the day's are used. "no": it could not be counted. */
export async function draftTurn(tutorClerkId: string): Promise<"yes" | "limit" | "no"> {
  // with no key nothing is asked of the AI, so there is nothing to count
  if (!process.env.ANTHROPIC_API_KEY) return "yes";
  const taken = await takeAsk(`status-draft:${tutorClerkId}`, DRAFTS_A_DAY);
  return taken.ok ? "yes" : taken.why === "limit" ? "limit" : "no";
}

/** With a key: the model picks among the real candidates, by number only; anything else is
 *  ignored (./homework-rec.ts choosePicks). Null with no key or fewer than two candidates. */
export async function modelChoice(
  candidates: readonly Pick[],
  first: string,
  transcript: string | null,
  until?: number
): Promise<number[] | null> {
  // only with a transcript to read: without one the rules' order stands, and nothing is spent
  if (candidates.length < 2 || !transcript) return null;
  const out = await askModel({
    job: "homework",
    maxTokens: 2000,
    effort: "low",
    // the writing has the most of what a tutor waits
    timeoutMs: until ? 10_000 : 25_000,
    until,
    system: [
      `Choose up to three homework practice sets for ${first}, an SAT student, after a tutoring session.`,
      "Choose only from the numbered list. Prefer what was taught and is still being missed.",
      'Answer with JSON only, like {"picks":[0,2]}.',
    ].join(" "),
    user: [
      candidates.map((c, i) => `${i}. ${c.skill}: ${c.why}`).join("\n"),
      `\nThe end of the session's transcript:\n${withoutTimes(transcript).slice(-20_000)}`,
    ].join("\n"),
  });
  try {
    const picks = (
      JSON.parse(out?.match(/\{[\s\S]*\}/)?.[0] ?? "null") as { picks?: unknown } | null
    )?.picks;
    return Array.isArray(picks) ? picks.filter((n): n is number => typeof n === "number") : null;
  } catch {
    return null;
  }
}
