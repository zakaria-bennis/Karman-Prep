// Pay was refused because the page was out of date, and a fresh one loads in its place: this carries that from one to
// the other, so the new page can say that nothing was charged, and a price that is no longer the one on the button. A browser that keeps nothing only loses the line.
const KEY = "kp-pay-refused";

export function keepRefused(amount: string): void {
  try {
    sessionStorage.setItem(KEY, amount);
  } catch {}
}

/** The sum that was on the button, or null. Once: the next load starts clean. */
export function wasRefused(): string | null {
  try {
    const was = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return was;
  } catch {
    return null;
  }
}

/** Loads the page again in place of one that may not take this payment. */
export function reopen(amount: string): void {
  keepRefused(amount);
  window.location.reload();
}
