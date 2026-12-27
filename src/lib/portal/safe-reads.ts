/*
 * Reads the student portal can open without: a failure counts as empty, is told to the screen or kept for later.
 */
import "server-only";
import { readAll } from "@/lib/db/read-all";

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

/** Every row of a paged read (readAll), or none when it fails, as `rows` reads one page. */
export function everyRow<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
  lost?: () => void
): Promise<T[]> {
  return readAll<T>(
    page as (
      from: number,
      to: number
    ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
  ).catch(() => {
    lost?.();
    return [] as T[];
  });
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
