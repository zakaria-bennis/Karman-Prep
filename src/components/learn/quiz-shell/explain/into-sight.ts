// How far the question's page moves so that what an explanation's step is about can be seen beside it.

/** Where something stands on the screen, from its top to its bottom. */
export type Span = { top: number; bottom: number };

/** The room left over and under what is brought into sight. */
const CLEAR = 40;

/** How far to scroll `page` for these, the first needed first: as many of them as fit in sight together. Nothing
 *  where they are all in sight; the least that does it where the first already is; else they come to the middle. */
export function intoSight(page: Span, wanted: readonly Span[]): number {
  const [first] = wanted;
  if (!first) return 0;
  const from = page.top + CLEAR;
  const to = page.bottom - CLEAR;
  const all = wanted.reduce((seen, s) => {
    const both = { top: Math.min(seen.top, s.top), bottom: Math.max(seen.bottom, s.bottom) };
    return both.bottom - both.top < to - from ? both : seen;
  }, first);
  const inSight = (s: Span) => s.top > from && s.bottom < to;
  if (inSight(all)) return 0;
  // one pixel more, so that the next step finds it in sight
  if (inSight(first)) return all.bottom >= to ? all.bottom - to + 1 : all.top - from - 1;
  return (all.top + all.bottom) / 2 - (page.top + page.bottom) / 2;
}
