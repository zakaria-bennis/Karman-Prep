// What is open inside a page of the portal is a step of its own in the browser's history: Progress's number, and on a
// phone the Mistake Log's sitting, a chat and a Settings folder. So Back, or a swipe on an iPhone, closes it before it
// leaves the page, and forward opens it again (study.ts does the same for the flashcards).
// A step keeps what is open at the same address (kpOpen), outermost first, and whose it is: a page drawn before the
// address has followed still stands at the last page's step, and must not take what was open there for its own.
// The page's own way back and Escape only change what is open: this follows them with the browser's Back, so no step is
// left behind.
import { useEffect, useLayoutEffect, useRef } from "react";
import { MARK } from "./play/backCloses";

/** What is open, outermost first: nothing, a sitting, its questions, one of them. */
export type Open = readonly string[];

const NONE: Open = [];
/** What the step the browser stands at says is open in this page: nothing, if the step is another page's. */
export const openHere = (owner: string): Open => {
  const step = (window.history.state as { kpOpen?: { owner: string; open: Open } } | null)?.kpOpen;
  return step?.owner === owner ? step.open : NONE;
};

const starts = (short: Open, long: Open) => short.every((x, i) => x === long[i]);
const same = (a: Open, b: Open) => a.length === b.length && starts(a, b);
/** The router's own state goes along, so the app stays on this page when the step is reached. A quiz's mark does
 *  not: a quiz opened over this step would take it for its own, and Back would close what is under the quiz. */
const marked = (owner: string, open: Open) => ({
  ...window.history.state,
  [MARK]: undefined,
  kpOpen: { owner, open },
});
const pageHere = () =>
  `${window.location.pathname} ${new URLSearchParams(window.location.search).get("page")}`;

export function useBackSteps({
  owner,
  on,
  open,
  show,
}: {
  /** The page these steps belong to. */
  owner: string;
  /** Whether what opens is a step: on a computer most of it opens beside the page, and is none. */
  on: boolean;
  open: Open;
  /** Opens this, and closes everything else. */
  show: (open: Open) => void;
}) {
  const now = useRef({ on, open, show });
  /** What the browser's step stands for. Kept here too: a refresh of the page's data writes the step anew, without it. */
  const at = useRef(NONE);
  const page = useRef("");
  /** On the way back over the steps of what was closed. */
  const leaving = useRef(false);
  const key = JSON.stringify(open);
  const seen = useRef(key);

  const settle = () => {
    const { on, open } = now.current;
    const from = at.current;
    if (!on || leaving.current || same(from, open)) return;
    if (open.length < from.length && starts(open, from)) {
      leaving.current = true;
      return window.history.go(open.length - from.length);
    }
    if (open.length > from.length && starts(from, open)) {
      for (let n = from.length + 1; n <= open.length; n++)
        window.history.pushState(marked(owner, open.slice(0, n)), "");
      // it opens at its top, whatever was scrolled before; Back finds the place that was left
      window.scrollTo({ top: 0 });
    }
    // the next question, or another chat, takes the place of the one before
    else window.history.replaceState(marked(owner, open), "");
    at.current = open;
  };

  // come back to by Back, or loaded again: what was open here is open again
  useLayoutEffect(() => {
    page.current = pageHere();
    at.current = openHere(owner);
    if (at.current.length) now.current.show(at.current);
    const moved = () => {
      // beside the page nothing open is a step: a step of something else, such as a quiz's, closes none of it
      if (!now.current.on && !leaving.current) return;
      if (pageHere() !== page.current) return; // another page, which reads its own step
      at.current = openHere(owner);
      if (leaving.current) {
        leaving.current = false;
        settle(); // more was closed on the way
      } else if (!same(at.current, now.current.open)) now.current.show(at.current);
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, [owner]);

  useEffect(() => {
    now.current = { on, open, show };
    if (pageHere() !== page.current) {
      page.current = pageHere();
      at.current = openHere(owner);
      leaving.current = false;
      return;
    }
    if (!on || leaving.current || same(openHere(owner), at.current)) return;
    // A refresh wrote the step anew: say again what is open. Not at once: on Back the router draws the page before
    // `moved` above hears of it, and the step just reached would be written over, so that the first Back did nothing.
    const later = setTimeout(() => {
      if (pageHere() === page.current && !leaving.current && !same(openHere(owner), at.current))
        window.history.replaceState(marked(owner, at.current), "");
    });
    return () => clearTimeout(later);
  });
  useEffect(() => {
    if (seen.current === key) return; // open since the page was: the address's own, not a step
    seen.current = key;
    settle();
  }, [key]);
}
