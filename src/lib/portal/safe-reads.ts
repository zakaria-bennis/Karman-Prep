/*
 * Reads the student portal can open without: a failure counts as empty, is told to the screen or kept for later.
 */
import "server-only";
import type { Unread } from "./data";

/** A read that may fail (a table not there yet) and then counts as empty; `lost` hears of a
 *  failure, so the screen can say it didn't load rather than show nothing. */
export async function rows<T>(
  q: PromiseLike<{ data: unknown; error: unknown }>,
  lost?: () => void
): Promise<T[]> {
  try {
    const { data, error } = await q;
    if (error) lost?.();
    return error || !data ? [] : (data as T[]);
  } catch {
    lost?.();
    return [];
  }
}

/** A read the page opens without: a failure is logged and counts as `none`. */
export function orNone<T>(read: Promise<T>, none: T, what: string, lost?: () => void): Promise<T> {
  return read.catch((e: unknown) => {
    console.error(`[portal] ${what} could not be read:`, e);
    lost?.();
    return none;
  });
}

/** Keeps a read's failure for whoever awaits it, without counting as unhandled in the meantime (the
 *  page may never await it: a student sent to onboarding first). */
export function quiet<T>(read: Promise<T>): Promise<T> {
  read.catch(() => undefined);
  return read;
}

/** The parts whose read failed, for the screens to say so (absent when all were read). */
export function unreadOf(
  told: ReadonlySet<Unread>,
  mistakes: boolean,
  rewards: boolean | undefined,
  homework: boolean | undefined
): { unread?: Unread[] } {
  const all: Unread[] = [...told];
  if (mistakes) all.push("mistakes");
  if (rewards) all.push("rewards");
  if (homework) all.push("homework");
  return all.length ? { unread: all } : {};
}
