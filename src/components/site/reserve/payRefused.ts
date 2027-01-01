import { RESERVE } from "@/lib/marketing/reserve-copy";

// Pay was refused because the page was out of date, and a fresh one loads in its place: this carries that from one to
// the other, so the new page can say that nothing was charged, and a price that is no longer the one on the button. Only
// the same page, loaded at once, says it: a checkout opened later for something else once did (2027-01-01). A browser
// that keeps nothing only loses the line.
const KEY = "kp-pay-refused";
const AT_ONCE = 60_000;

export function keepRefused(amount: string, what = ""): void {
  try {
    const was = { amount, what, page: window.location.pathname, at: Date.now() };
    sessionStorage.setItem(KEY, JSON.stringify(was));
  } catch {}
}

/** The sum that was on the button and what it was for, or null. Once: the next load starts clean. */
export function wasRefused(): { amount: string; what: string } | null {
  try {
    const kept = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const was =
      kept && (JSON.parse(kept) as { amount: string; what: string; page: string; at: number });
    return was && was.page === window.location.pathname && Date.now() - was.at < AT_ONCE
      ? { amount: was.amount, what: was.what }
      : null;
  } catch {
    return null;
  }
}

/** What the page that came in its place says at the button: what it is for now, and its price, where they are not what
 *  was on the button (another SAT at the same price looked like the same page, 2027-01-01). */
export function whyReopened(now: {
  amount: string;
  what: string;
  info?: string | null;
}): string | null {
  const was = wasRefused();
  if (!was) return null;
  const W = RESERVE.payPage.errors;
  return [
    W.changed,
    was.what !== now.what && W.what.replace("{what}", now.what),
    was.amount !== now.amount && W.price.replace("{amount}", now.amount),
    now.info,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Loads the page again in place of one that may not take this payment. */
export function reopen(amount: string, what: string): void {
  keepRefused(amount, what);
  window.location.reload();
}
