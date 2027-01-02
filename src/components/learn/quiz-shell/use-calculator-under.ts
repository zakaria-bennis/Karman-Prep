"use client";
// On a tablet held upright the calculator stands under the question, not over it: it takes the lower part of the
// screen (wide.css) and the question keeps the upper. The calculator holds everything beside it still while it has
// a whole screen (it is modal there), so the question's frame scrolls in place of its page, from the line the
// student was on, and a tap on the question puts the calculator away.
import { useLayoutEffect, useRef } from "react";

const FRAME = '[data-quiz-split-frame]:not(:has([data-exiting="true"]))';
/** Whether it has the whole screen; docked (from 1024 wide), it already stands beside the question. */
const WHOLE = '[data-calculator-window][data-mode="fullscreen"]';
/** Below this height there is no room for both, and the calculator keeps the screen. */
const ROOM = "(min-height: 900px)";

export function useCalculatorUnder(open: boolean, close: () => void) {
  const putAway = useRef(close);
  putAway.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    const shell = document.querySelector<HTMLElement>("[data-quiz-shell]");
    const frame = shell?.querySelector<HTMLElement>(FRAME);
    if (!shell || !frame?.querySelector(WHOLE) || !window.matchMedia?.(ROOM).matches) return;
    const page = frame.querySelector<HTMLElement>("[data-quiz-scroll]");
    const at = page?.scrollTop ?? 0;
    const foot = window.innerHeight - (frame.parentElement?.getBoundingClientRect().bottom ?? 0);
    shell.style.setProperty("--quiz-foot-h", `${Math.round(foot)}px`);
    shell.setAttribute("data-calculator-under", "");
    frame.scrollTop = at;
    // the question is inert, so what is pressed on it is its frame
    const press = (e: MouseEvent) => {
      if (e.target === frame) putAway.current();
    };
    frame.addEventListener("click", press);
    return () => {
      const back = frame.scrollTop;
      shell.removeAttribute("data-calculator-under");
      if (page) page.scrollTop = back;
      frame.removeEventListener("click", press);
    };
  }, [open]);
}
