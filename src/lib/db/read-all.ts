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
