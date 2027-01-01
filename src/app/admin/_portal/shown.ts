/** As many rows as a long list shows at once, and as many as one press on "Show more" adds. */
export const STEP = 200;
/** Past this a page is too heavy to draw: a search is the way to anyone further down. */
const MOST = 20_000;

/** How many rows the address asks for (?show=400): whole steps, and never fewer than the first. */
export function shownOf(asked: string | string[] | undefined): number {
  const n = Math.floor(Number(asked) / STEP) * STEP;
  return Number.isFinite(n) ? Math.min(MOST, Math.max(STEP, n)) : STEP;
}

/** The same list with one step more, whatever else its address holds. */
export function moreOf(path: string, shown: number): string {
  const [page, query] = path.split("?");
  const p = new URLSearchParams(query);
  p.set("show", String(shown + STEP));
  return `${page}?${p}`;
}
