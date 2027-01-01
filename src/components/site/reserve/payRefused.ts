// Pay was refused because the page was out of date, and a fresh one loads in its place: this carries that from one to
// the other, so the new page can say that nothing was charged, and a price that is no longer the one on the button. Only
// the same page, loaded at once, says it: a checkout opened later for something else once did (2027-01-01). A browser
// that keeps nothing only loses the line.
const KEY = "kp-pay-refused";
const AT_ONCE = 60_000;

export function keepRefused(amount: string): void {
  try {
    const was = { amount, page: window.location.pathname, at: Date.now() };
    sessionStorage.setItem(KEY, JSON.stringify(was));
  } catch {}
}

/** The sum that was on the button, or null. Once: the next load starts clean. */
export function wasRefused(): string | null {
  try {
    const kept = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const was = kept && (JSON.parse(kept) as { amount: string; page: string; at: number });
    return was && was.page === window.location.pathname && Date.now() - was.at < AT_ONCE
      ? was.amount
      : null;
  } catch {
    return null;
  }
}

/** Loads the page again in place of one that may not take this payment. */
export function reopen(amount: string): void {
  keepRefused(amount);
  window.location.reload();
}
