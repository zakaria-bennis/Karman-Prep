// Supabase hands back at most 1,000 rows per read (supabase/config.toml max_rows), and asking for more
// does not lift it: a longer list is cut off with no error. readAll pages through with .range() until
// a short page comes back, and throws when any page fails, so a failed read is never mistaken for an
// empty one (review finding B4, 2026-11-30). The query must have a stable order (its primary key).

export const PAGE = 1000;

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export class ReadFailed extends Error {}

export async function readAll<T>(
  page: (from: number, to: number) => Page<T>,
  max = 50_000
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new ReadFailed(error.message);
    const got = data ?? [];
    out.push(...got);
    if (got.length < PAGE) return out;
  }
  throw new ReadFailed(`More than ${max} rows`);
}

type Count = PromiseLike<{ count: number | null; error: { message: string } | null }>;

/** As readAll, for a long list read on a page load or a quiz start: one count first, then the pages
 *  side by side, `together` at a time, so 20,000 rows cost about two round trips, not twenty in a
 *  row (data audit review, 2026-12-04). Never a partial list: a failed page, or more rows than `max`,
 *  throws. A row added between the count and the pages is read on the next load. */
export async function readAllCounted<T>(
  count: () => Count,
  page: (from: number, to: number) => Page<T>,
  { max = 200_000, together = 6 }: { max?: number; together?: number } = {}
): Promise<T[]> {
  const counted = await count();
  if (counted.error) throw new ReadFailed(counted.error.message);
  const total = counted.count ?? 0;
  if (total > max) throw new ReadFailed(`More than ${max} rows`);
  const starts: number[] = [];
  for (let from = 0; from < total; from += PAGE) starts.push(from);
  const pages: T[][] = new Array(starts.length);
  for (let i = 0; i < starts.length; i += together)
    await Promise.all(
      starts.slice(i, i + together).map(async (from, j) => {
        const { data, error } = await page(from, from + PAGE - 1);
        if (error) throw new ReadFailed(error.message);
        pages[i + j] = data ?? [];
      })
    );
  return pages.flat();
}
