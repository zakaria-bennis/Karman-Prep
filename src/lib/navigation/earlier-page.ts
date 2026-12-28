/**
 * Whether the browser's back leads to an earlier page of this site. `history.length` cannot say: it also counts
 * the page of another site, or the empty new tab, that a saved link was opened from, and a back button would
 * then take a student out of Karman (founder's top bars, 2026-12-27). The browser's own list of this site's
 * pages can; a browser without that list is asked the old way.
 */
export function hasEarlierPage(): boolean {
  const list = (window as { navigation?: { canGoBack?: boolean } }).navigation;
  return list?.canGoBack ?? window.history.length > 1;
}
