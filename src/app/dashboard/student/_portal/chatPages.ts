// The messages the page holds of one chat: the newest page, which is read again and again, and the older ones it
// was asked for (scrolling up). `more` is where the next older page begins, null when there is none.
type Row = { id: string; created_at: string };
export type Page<T> = { rows: T[]; more: string | null };

/** One of these two came first. Two messages can be of the same instant: then the id tells, as on the server. */
const order = (a: Row, b: Row) =>
  Date.parse(a.created_at) - Date.parse(b.created_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const endOf = (more: string): Row => {
  const at = more.lastIndexOf("~");
  return { created_at: more.slice(0, at), id: more.slice(at + 1) };
};

/** Lays the newest page over what was held, oldest first. Null when the two do not meet (more was written since
 *  than one page holds): what was held then has a gap after it. */
export function layNewest<T extends Row>(held: Page<T> | undefined, page: Page<T>): Page<T> | null {
  const rows = [...page.rows].sort(order);
  if (!held || page.more === null) return { rows, more: page.more };
  const end = endOf(page.more);
  const older = held.rows.filter((r) => order(r, end) < 0);
  // what was held reaches up to this page, or into it
  const meets = held.rows.some((r) => order(r, end) >= 0) || held.more === page.more;
  return meets ? { rows: [...older, ...rows], more: older.length ? held.more : page.more } : null;
}

/** Puts an older page before what is held. */
export function layOlder<T extends Row>(held: Page<T>, page: Page<T>): Page<T> {
  const have = new Set(held.rows.map((r) => r.id));
  return {
    rows: [...page.rows.filter((r) => !have.has(r.id)), ...held.rows].sort(order),
    more: page.more,
  };
}

/** A page of messages as the server sends it. */
export type Found<T> = { messages?: T[]; nextBefore?: string | null; closed?: boolean };
export const pageOf = <T>(body: Found<T>): Page<T> => ({
  rows: body.messages ?? [],
  more: body.nextBefore ?? null,
});
