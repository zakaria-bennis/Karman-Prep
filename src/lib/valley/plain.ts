/*
 * The lighter drawing, for a device that is still too slow with its fewest pixels (flight/sharpness.ts, `strained`):
 * half the steps through the mist, no finest grain in the rock, and trees only where they can be told apart. Chosen by
 * the device itself, and kept for the visit, so the next page starts with it.
 */
const KEY = "karman:valley-plain";

export function plainKept(): boolean {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function keepPlain() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    /* storage blocked: for this page only */
  }
}
