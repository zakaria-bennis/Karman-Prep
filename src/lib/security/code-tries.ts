import "server-only";
// Every place a code is typed (an outside tutor's, a class's, an access code) counts the tries of an account:
// a few in a minute, and this many wrong ones in a day. A code that works is not counted.
import { takeAsk } from "@/lib/question-ask/limit";
import { TOO_MANY_TRIES, withinLimit } from "./rate-limit";

export const WRONG_CODES_A_DAY = 40;
export const TOO_MANY_TODAY =
  "You've tried a lot of codes today. Try again tomorrow, or write to us.";

/** Runs `enter` when this account may try a code now, else says why not. */
export async function tryCode<T extends { ok: boolean }>(
  clerkId: string,
  enter: () => Promise<T>
): Promise<T | { refused: string }> {
  if (!(await withinLimit("form", clerkId))) return { refused: TOO_MANY_TRIES };
  const taken = await takeAsk(`code:${clerkId}`, WRONG_CODES_A_DAY);
  if (!taken.ok && taken.why === "limit") return { refused: TOO_MANY_TODAY };
  // a count that could not be read never keeps a class from joining
  const back = taken.ok ? taken.giveBack : async () => {};
  try {
    const answer = await enter();
    if (answer.ok) await back();
    return answer;
  } catch (e) {
    await back(); // our own trouble, not a wrong code
    throw e;
  }
}
