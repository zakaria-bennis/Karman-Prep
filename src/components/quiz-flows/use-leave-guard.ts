"use client";
// Asks before a student leaves the level check, whichever way they go: its Exit button, a link on the
// screen, or the browser's Back (a swipe on a phone). Closing or reloading the tab is not asked about: a
// browser lets no page draw that question itself, and nothing is lost there, because each answer is saved
// as it is given (src/lib/quiz/kept-answers.ts).
//
// Back cannot be refused, only answered. So while the check is open there is one more entry in the tab's
// history, the same page again: Back lands on the page the student is already on, the question comes up, and
// the entry is put back.
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const MARK = "karmanStay";
const marked = () => !!(window.history.state as Record<string, unknown> | null)?.[MARK];
/** The router's own state goes along, so the app stays on this page when the entry is reached. */
const mark = () => window.history.pushState({ ...window.history.state, [MARK]: true }, "");

/** The way out waits a moment to be taken down: React runs an effect twice in development. */
let takingDown: ReturnType<typeof setTimeout> | undefined;

/** Goes back over the extra entry without the app hearing of it. */
function unmark() {
  if (!marked()) return;
  const quiet = (e: PopStateEvent) => e.stopImmediatePropagation();
  window.addEventListener("popstate", quiet, { capture: true, once: true });
  window.history.back();
}

export function useLeaveGuard(active: boolean, exitHref: string) {
  const router = useRouter();
  /** Where the student was going, while they are asked. */
  const [to, setTo] = useState<string | null>(null);
  const going = useRef(false);

  useEffect(() => {
    if (!active) return;
    clearTimeout(takingDown);
    if (!marked()) mark();
    const onBack = (e: PopStateEvent) => {
      if (going.current) return;
      e.stopImmediatePropagation();
      if (marked()) return;
      mark();
      setTo(exitHref);
    };
    const onLink = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download"))
        return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname)
        return;
      e.preventDefault();
      e.stopPropagation();
      setTo(url.pathname + url.search + url.hash);
    };
    // ahead of the router and of React, which both listen further in
    window.addEventListener("popstate", onBack, true);
    window.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("popstate", onBack, true);
      window.removeEventListener("click", onLink, true);
      takingDown = setTimeout(unmark, 0);
    };
  }, [active, exitHref]);

  const ask = useCallback(() => setTo(exitHref), [exitHref]);
  const stay = useCallback(() => setTo(null), []);
  const leave = useCallback(() => {
    going.current = true;
    // over the extra entry, so Back from the next page comes straight here and not here twice
    router.replace(to ?? exitHref);
  }, [router, to, exitHref]);
  return { asking: active && to !== null, ask, stay, leave };
}
