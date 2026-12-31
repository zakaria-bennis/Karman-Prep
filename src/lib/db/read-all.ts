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

/** A list of ids travels in the read's address, which holds about 200 of them before it is refused (414). */
const IDS = 100;

/** Reads a list of ids a hundred at a time, side by side, however long it is: a big school has more classes and
 *  students than one address holds. The rows keep their order within each hundred ids; no ids, no read. */
export async function inParts<T>(
  ids: readonly string[],
  read: (part: string[]) => Promise<T[]>
): Promise<T[]> {
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS) parts.push(ids.slice(i, i + IDS));
  return (await Promise.all(parts.map(read))).flat();
}

/** As readAll, for the rows of a list of ids (inParts). */
export const readAllIn = <T>(
  ids: readonly string[],
  page: (part: string[], from: number, to: number) => Page<T>
): Promise<T[]> => inParts(ids, (part) => readAll((from, to) => page(part, from, to)));

type Counted<T> = PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
  count?: number | null;
}>;

/** What a page of readAllCounted asks its select for: the first one, how many rows there are. */
export const COUNTED = { count: "exact" } as const;

/** As readAll, for a long list read on a page load or a quiz start: the first page says how many rows
 *  there are, and the others follow side by side, `together` at a time, so up to 1,000 rows cost one
 *  round trip and 20,000 about two, not twenty in a row (data audit review, 2026-12-04; the count
 *  comes with the first page since the speed round, 2026-12-27). `page` gives its third argument to its
 *  select. Never a partial list: a failed page, or more rows than `max`, throws. A row added while the
 *  pages are read is read on the next load. */
export async function readAllCounted<T>(
  page: (from: number, to: number, count?: typeof COUNTED) => Counted<T>,
  { max = 200_000, together = 6 }: { max?: number; together?: number } = {}
): Promise<T[]> {
  const read = async (from: number, count?: typeof COUNTED) => {
    const { data, error, count: total } = await page(from, from + PAGE - 1, count);
    if (error) throw new ReadFailed(error.message);
    return { rows: data ?? [], total };
  };
  const first = await read(0, COUNTED);
  if (typeof first.total !== "number") {
    if (first.rows.length < PAGE) return first.rows;
    throw new ReadFailed("A full page came without its count");
  }
  if (first.total > max) throw new ReadFailed(`More than ${max} rows`);
  const starts: number[] = [];
  for (let from = PAGE; from < first.total; from += PAGE) starts.push(from);
  const pages: T[][] = [];
  for (let i = 0; i < starts.length; i += together)
    pages.push(
      ...(await Promise.all(
        starts.slice(i, i + together).map(async (from) => (await read(from)).rows)
      ))
    );
  return [first.rows, ...pages].flat();
}
