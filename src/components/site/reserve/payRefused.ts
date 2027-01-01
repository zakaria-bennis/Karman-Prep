// Pay was refused because the page was out of date, and a fresh one loads in its place: this carries that from one to
// the other, so the new page can say that nothing was charged. A browser that keeps nothing only loses the line.
const KEY = "kp-pay-refused";

export function keepRefused(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
}

/** Once: the next load starts clean. */
export function wasRefused(): boolean {
  try {
    const was = sessionStorage.getItem(KEY) !== null;
    sessionStorage.removeItem(KEY);
    return was;
  } catch {
    return false;
  }
}
