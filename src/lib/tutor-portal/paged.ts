// Small helpers the tutor portal's reads share (overnight review, 2026-11-30):
//   allPages   the database hands back at most 1,000 rows per read (supabase/config.toml), and asking
//              for more does not lift it, so a long list is read a page at a time until a short
//              page comes back. A failed read is asked once more, since a list cut short tells a tutor
//              something false (a student who practiced today read as "Quiet"); then it counts as
//              the end, or with `strict` throws, where a short list would be written back.
//   needed     one list the page cannot do without: asked once more when it fails, then it throws, so
//              a failed read is never told as "No students yet".
//   dayIn      today's date in a time zone ("YYYY-MM-DD"), so "due today" and "late" follow the
//              tutor's own clock, not London's.
// Pure, so it is unit-tested (paged.test.ts).

import { dayFormat } from "@/lib/daily-ten/day-format";

export const PAGE = 1000;

export async function allPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: unknown; error: unknown }>,
  { max = 50_000, strict = false }: { max?: number; strict?: boolean } = {}
): Promise<T[]> {
  const out: T[] = [];
  const read = async (from: number) => {
    try {
      const { data, error } = await page(from, from + PAGE - 1);
      return error || !Array.isArray(data) ? null : (data as T[]);
    } catch {
      return null;
    }
  };
  for (let from = 0; from < max; from += PAGE) {
    const got = (await read(from)) ?? (await read(from));
    if (!got && strict) throw new Error("a list could not be read to its end");
    if (!got) break;
    out.push(...got);
    if (got.length < PAGE) break;
  }
  return out;
}

/** allPages for the rows of a long list of people (or anything named by id), the parts of `chunks` side by side.
 *  Each part comes in the page's own order; nobody's rows are split between two. */
export const pagesOf = async <T>(
  ids: readonly string[],
  page: (
    some: string[],
    from: number,
    to: number
  ) => PromiseLike<{ data: unknown; error: unknown }>,
  options?: { max?: number; strict?: boolean }
): Promise<T[]> =>
  (
    await Promise.all(
      chunks([...new Set(ids)]).map((some) =>
        allPages<T>((from, to) => page(some, from, to), options)
      )
    )
  ).flat();

/** needed, the same way. */
export const neededOf = async <T>(
  ids: readonly string[],
  read: (some: string[]) => PromiseLike<{ data: unknown; error: unknown }>
): Promise<T[]> =>
  (await Promise.all(chunks([...new Set(ids)]).map((some) => needed<T>(() => read(some))))).flat();

export async function needed<T>(
  read: () => PromiseLike<{ data: unknown; error: unknown }>
): Promise<T[]> {
  return again(async () => {
    const { data, error } = await read();
    if (error) throw error;
    return (data ?? []) as T[];
  });
}

/** Does it once more when it fails; the second failure is thrown. */
export async function again<T>(job: () => Promise<T>): Promise<T> {
  try {
    return await job();
  } catch {
    return job();
  }
}

/** Splits a long list of ids so each read's address stays short. 300 ids made an address the database
 *  refuses (414, over 8 KB), and the refused part read as no practice at all; 100 is under 4 KB. */
export function chunks<T>(items: readonly T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export function dayIn(zone: string, ms: number): string {
  try {
    return dayFormat(zone).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(0, 10);
  }
}

/** A read the page can do without: a failed one counts as empty. The students, classes and sessions
 *  are `needed`, so the page says it didn't load. */
export async function rows<T>(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<T[]> {
  try {
    const { data, error } = await q;
    return error || !data ? [] : (data as T[]);
  } catch {
    return [];
  }
}
