/*
 * One read of an account's users row that tells "there is no account" from "the account could not be
 * read". They were the same null, so a moment's database or network failure sent a student who has an
 * account to /onboarding, and a parent or tutor to the student portal (seen on the dev server,
 * 2026-12-09: a signed-in student reloaded their portal and landed on /onboarding).
 *
 * A failed read is tried once more after a short wait; if it fails again it throws, and the page shows
 * the error screen with Try again (app/error.tsx). Only a read that worked and found no row says "no
 * account", which is what still sends a brand-new account to onboarding.
 */

/** How long to wait before the one retry: long enough for a dropped connection to come back. */
export const ACCOUNT_RETRY_MS = 250;

/** The account could not be read: not the same as having none. */
export class AccountReadError extends Error {
  constructor(cause: unknown) {
    const why =
      cause && typeof cause === "object" && "message" in cause
        ? String((cause as { message: unknown }).message)
        : String(cause);
    super(`The account could not be read: ${why}`, { cause });
    this.name = "AccountReadError";
  }
}

type Answer<T> = { data: T | null; error: unknown };

/** Runs `read` (a fresh query each time), once more after a short wait if it fails. The row, or null
 *  when the read worked and there is none; throws AccountReadError when both tries failed. */
export async function readAccount<T>(
  read: () => PromiseLike<Answer<T>>,
  wait: number = ACCOUNT_RETRY_MS
): Promise<T | null> {
  const once = async (): Promise<Answer<T>> => {
    try {
      return await read();
    } catch (error) {
      return { data: null, error: error ?? new Error("unknown") };
    }
  };
  let answer = await once();
  if (answer.error) {
    await new Promise((done) => setTimeout(done, wait));
    answer = await once();
  }
  if (answer.error) throw new AccountReadError(answer.error);
  return answer.data ?? null;
}
