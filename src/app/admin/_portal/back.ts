"use client";

// The browser's Back while words are typed and not saved. Back cannot be refused, only answered: while something is
// held there is one more entry in the tab's history, the same page again, so Back lands on the page he is on, the
// question comes up, and the entry is put back. The level check asks the same way (quiz-flows/use-leave-guard.ts).

import { MARK as WINDOW, afterTheWayBack } from "@/app/dashboard/student/_portal/play/backCloses";

const MARK = "karmanUnsaved";
type Entry = { href: string; state: unknown };

/** The page the extra entry stands over, while there is one. */
let over: Entry | null = null;
let ask: (() => Promise<boolean>) | null = null;
let takingDown: ReturnType<typeof setTimeout> | undefined;
/** The extra entry on its way out, which takes the browser a moment. */
let goingDown: Promise<void> | null = null;

const here = () => window.location.href;
/** On the extra entry. The router may have written its own state over the mark, so the address counts too. */
const onExtra = () =>
  !!(window.history.state as Record<string, unknown> | null)?.[MARK] || over?.href === here();

/** A window open over the page has a step of its own, above the extra entry (SheetPhone.tsx): it is taken back as the
 *  window closes, and only then is it ours to go on from. */
const windowGone = () =>
  new Promise<void>((done) =>
    (window.history.state as Record<string, unknown> | null)?.[WINDOW]
      ? afterTheWayBack(done)
      : done()
  );

/** The router's own state goes along, so the app stays on this page when the entry is reached, and hears nothing. */
function put(entry: Entry) {
  window.history.pushState(
    { ...(entry.state as object | null), [MARK]: entry.href },
    "",
    entry.href
  );
  over = entry;
}

/** How many entries lie before this one. An old browser only tells how many there are in all. */
const before = () =>
  (window as { navigation?: { currentEntry?: { index: number } | null } }).navigation?.currentEntry
    ?.index ?? window.history.length - 1;

function onBack(e: PopStateEvent) {
  const was = over;
  if (!was || !ask) return;
  // back over a window's step, onto the extra entry: the window closes, and he has left nothing
  if ((window.history.state as Record<string, unknown> | null)?.[MARK]) return;
  e.stopImmediatePropagation();
  // one step lands under the extra entry; the browser's own list of pages can land further back
  const steps = here() === was.href ? 2 : 1;
  put(steps === 2 ? { href: was.href, state: window.history.state } : was);
  void ask().then(async (yes) => {
    if (!yes) return;
    drop();
    // the question stood in a window
    await windowGone();
    // opened in a tab of its own, there is nothing behind this page to go back to
    // (a whole new page: the router is not at hand here, and its history was just stepped over)
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (before() < steps) window.location.assign("/admin");
    else window.history.go(-steps);
  });
}

function drop() {
  over = null;
  window.removeEventListener("popstate", onBack, true);
}

/** From now on Back asks. */
export function guardBack(question: () => Promise<boolean>): void {
  clearTimeout(takingDown);
  ask = question;
  // words typed again while the last entry is still going: one put up now would go in its place
  if (goingDown) return void goingDown.then(() => ask === question && guardBack(question));
  if (over && onExtra()) return;
  put({ href: here(), state: window.history.state });
  // ahead of the router, which listens further in
  window.addEventListener("popstate", onBack, true);
}

/** Back is the browser's own again: the extra entry goes, and the app does not hear of it. */
export async function freeBack(): Promise<void> {
  clearTimeout(takingDown);
  ask = null;
  if (!over) return goingDown ?? undefined;
  const extra = onExtra();
  drop();
  return extra ? stepBack() : undefined;
}

/** After a reload he stands on the extra entry, and nothing knows of it any more: the first Back would show the same
 *  page again. It goes as soon as the page is there. */
export function dropLeftover(): void {
  const mark = (window.history.state as Record<string, unknown> | null)?.[MARK];
  if (!over && !goingDown && mark === here()) void stepBack();
}

/** One step back that the app does not hear of. */
function stepBack(): Promise<void> {
  goingDown = windowGone().then(oneBack);
  return goingDown;
}

const oneBack = () =>
  new Promise<void>((done) => {
    const end = () => {
      clearTimeout(late);
      window.removeEventListener("popstate", quiet, true);
      goingDown = null;
      done();
    };
    const quiet = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      end();
    };
    // where the browser never answers, he goes on all the same
    const late = setTimeout(end, 500);
    window.addEventListener("popstate", quiet, true);
    window.history.back();
  });

/** The same in a moment, unless words are held again by then: React runs an effect twice in development. */
export function freeBackSoon(): void {
  clearTimeout(takingDown);
  takingDown = setTimeout(() => void freeBack(), 0);
}
