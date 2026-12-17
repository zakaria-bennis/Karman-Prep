// The alert's reads, which fail closed (review, 2026-12-17). A read that fails, or that the
// database cuts short, could hide the very answer that excuses a student (a question met before, a
// classmate's different answer), so it never reads as "nothing found": it stops the check, and
// that student gets no alert this time. Pure, so it is unit-tested (reads.test.ts).
import { PAGE } from "@/lib/tutor-portal/paged";

/** A read failed or came back cut short: no alert for this student this time. */
export class ReadFailed extends Error {}

type Answer = PromiseLike<{ data: unknown; error: unknown }>;

/** One read that must come back whole: an error, or a full page of 1,000 (more may have been cut),
 *  stops the check. Use it only where far fewer than 1,000 rows are expected. */
export async function rows<T>(q: Answer, what: string): Promise<T[]> {
  let data: unknown;
  let error: unknown;
  try {
    ({ data, error } = await q);
  } catch {
    throw new ReadFailed(what);
  }
  if (error || !Array.isArray(data)) throw new ReadFailed(what);
  if (data.length >= PAGE) throw new ReadFailed(`${what}: cut at ${PAGE}`);
  return data as T[];
}

/** Every row, a page of 1,000 at a time, until a short page. The read must order by something
 *  unique, or a row can slip between two pages. Past `max` rows the check stops rather than guess. */
export async function pages<T>(
  page: (from: number, to: number) => Answer,
  what: string,
  max = 50_000
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    if (from >= max) throw new ReadFailed(`${what}: more than ${max}`);
    let data: unknown;
    let error: unknown;
    try {
      ({ data, error } = await page(from, from + PAGE - 1));
    } catch {
      throw new ReadFailed(what);
    }
    if (error || !Array.isArray(data)) throw new ReadFailed(what);
    out.push(...(data as T[]));
    if (data.length < PAGE) return out;
  }
}
