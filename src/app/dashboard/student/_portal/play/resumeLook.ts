// The first look a page takes at whether this tab had an activity open (resume.ts). It stands apart so that the portal
// can look without the code that checks and reopens one, which loads only when something was left open.

/** Where the open activity is kept, in the tab's own storage. */
export const KEPT_KEY = "karman-play-open";

export function anythingKept(): boolean {
  try {
    return sessionStorage.getItem(KEPT_KEY) !== null;
  } catch {
    return false; // storage blocked: nothing is kept
  }
}

/** Whether what was left open is the review of one full-length exam's mistakes. */
export function examReviewKept(): boolean {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEPT_KEY) ?? "null");
    return kept?.request?.kind === "review" && kept.request.exam !== undefined;
  } catch {
    return false; // unreadable, or storage blocked
  }
}

/** Only the first look at the portal after a load reopens anything: a page that lives on (a tab
 *  change, a refresh of its data) never pulls the student back in. */
let lookedOnPage = false;
const heard = new Set<() => void>();

/** Told once the first look has decided. */
export function onLooked(l: () => void) {
  heard.add(l);
  return () => void heard.delete(l);
}

/** Something was left open and the first look is still to come: a quiz is about to take the screen. */
export const willReopen = () => !lookedOnPage && anythingKept();

/** Whether this is the page's first look (true once). */
export function firstLook(): boolean {
  if (lookedOnPage) return false;
  lookedOnPage = true;
  return true;
}

/** Forget the first look (tests). */
export function resetFirstLook() {
  lookedOnPage = false;
}

/** What the first look decided, on the page root. Read by the end-to-end reload test, so "nothing
 *  reopened" is checked only after the look has really happened. */
export function sayLooked(decided: "reopening" | "none") {
  document.documentElement.setAttribute("data-resume-looked", decided);
  heard.forEach((l) => l());
}
