"use client";

// The keyboard's place, and what a press did, said out loud.
//   useKeptFocus   when what the keyboard was on goes away (a row taken out, a step left, a box closed), the
//                  browser drops the focus and the next Tab starts from the top. It goes to the heading of the
//                  piece it was in instead. A button that was only off while it worked gets it back. Put on
//                  the portal itself (Shell.tsx), so it holds for every page and every box.
//   land           puts it somewhere on purpose: a page's name when the page opens, the first new row of a list
//   useComeTo      the same for a piece of the page that was out of view
//   toNewRows      the same for the rows "Show all" brings
//   say            tells a screen reader what just happened, where the page shows it by the change itself
import { useEffect, useState, type RefObject } from "react";

const HEADING = "h1, h2, h3";

/** Focus here. A heading shows no ring (tutor.module.css): it is no control. */
export function land(el: Element | null | undefined) {
  if (!(el instanceof HTMLElement)) return;
  if (el.matches(HEADING) && !el.hasAttribute("tabindex")) el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

/** Comes to a piece of the page once what was pressed is drawn in it: into view if it is not, with the keyboard on
 *  its name. */
export function useComeTo(piece: RefObject<HTMLElement | null>) {
  const [went, setWent] = useState(0);
  useEffect(() => {
    const name = went > 0 && piece.current?.querySelector(HEADING);
    if (!name) return;
    land(name);
    const { top } = name.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight / 2)
      piece.current?.scrollIntoView?.({ block: "start" });
  }, [went, piece]);
  return () => setWent((n) => n + 1);
}

/** "Show all", which stands after its list: on to the first row it brings. Called as it is pressed. */
export function toNewRows({ currentTarget }: { currentTarget: HTMLElement }) {
  const round = currentTarget.parentElement;
  const rows = () => [...(round?.querySelectorAll("li") ?? [])];
  const had = new Set(rows());
  requestAnimationFrame(() => {
    const row = rows().find((x) => !had.has(x));
    land(row?.querySelector("button:not(:disabled), a[href]"));
  });
}

/** What the keyboard was on, and every piece of the page round it, from the inside out. */
interface Place {
  on: HTMLElement;
  round: Element[];
  /** It was off for a moment: the browser takes the focus from it, and does not give it back. */
  off?: boolean;
}

const isOff = (el: HTMLElement) => el.matches(":disabled");
const inBox = (p: Place) => p.round.some((x) => x.matches("[role='dialog']"));

export function useKeptFocus() {
  useEffect(() => {
    const shell = document.querySelector(".kp-shell");
    if (!shell) return;
    let last: Place | null = null;
    /** Where the page was left for the box that is open over it. */
    let under: Place | null = null;
    /** On its way from one control to the next. What it leaves may close meanwhile (a list under a field), and
     *  nothing has the focus for that moment: it is not lost, and must not be caught. */
    let between = 0;
    const leaves = (e: FocusEvent) => {
      if (!e.relatedTarget) return;
      window.clearTimeout(between);
      // unless what it was going to went away too
      between = window.setTimeout(() => {
        between = 0;
        look();
      });
    };
    const seen = (e: Event) => {
      window.clearTimeout(between);
      between = 0;
      const on = e.target as HTMLElement;
      const round: Element[] = [];
      for (let x = on.parentElement; x && shell.contains(x); x = x.parentElement) round.push(x);
      const now = { on, round };
      if (!inBox(now)) under = null;
      else if (last && !inBox(last)) under = last;
      last = now;
    };
    // a press on the page itself leaves nothing focused, on purpose
    const pressed = () => {
      if (last && !inBox(last)) under = last;
      last = null;
    };
    const back = (to: Place) => {
      if (to.on.isConnected && !isOff(to.on)) return to.on.focus({ preventScroll: true });
      const piece = to.round.find((x) => x.isConnected && x.querySelector(HEADING));
      land(piece?.querySelector(HEADING));
    };
    const look = () => {
      if (!last || between) return;
      const { on } = last;
      if (on.isConnected && isOff(on)) last.off = true;
      const now = document.activeElement;
      if (now && now !== document.body) return;
      if (!on.isConnected) back(inBox(last) && !last.round.some(isOpenBox) && under ? under : last);
      else if (last.off && !isOff(on)) back(last);
    };
    const isOpenBox = (x: Element) => x.isConnected && x.matches("[role='dialog']");
    shell.addEventListener("focusin", seen);
    // before the page hears it, and closes anything
    shell.addEventListener("focusout", leaves as EventListener, true);
    shell.addEventListener("pointerdown", pressed);
    const watch = new MutationObserver(look);
    watch.observe(shell, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    return () => {
      window.clearTimeout(between);
      shell.removeEventListener("focusin", seen);
      shell.removeEventListener("focusout", leaves as EventListener, true);
      shell.removeEventListener("pointerdown", pressed);
      watch.disconnect();
    };
  }, []);
}

/** How long what was said can be found again: after that it is about something long past, maybe on another page. */
const SAID_MS = 10_000;
let hears: ((words: string, over?: boolean) => void) | null = null;
export const say = (words: string) => hears?.(words);
/** These words are no longer so: the list they told of has closed. What was said since stays. */
export const unsay = (words: string) => hears?.(words, true);

/** Where `say` is heard. Each time a new line, so the same words twice are said twice. */
export function Said() {
  const [said, setSaid] = useState({ words: "", n: 0 });
  useEffect(() => {
    hears = (words, over) =>
      setSaid((was) =>
        !over ? { words, n: was.n + 1 } : was.words === words ? { ...was, words: "" } : was
      );
    return () => void (hears = null);
  }, []);
  useEffect(() => {
    if (!said.words) return;
    const past = window.setTimeout(() => unsay(said.words), SAID_MS);
    return () => window.clearTimeout(past);
  }, [said]);
  return (
    // at the top: after the page it would make every page a pixel taller than the window
    <p className="sr-only" style={{ top: 0 }} role="status">
      <span key={said.n}>{said.words}</span>
    </p>
  );
}
