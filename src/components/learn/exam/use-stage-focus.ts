"use client";
import { useEffect, useRef } from "react";

/** The keyboard goes along when an exam moves on by itself. A module, the break and the result each take the place
 *  of the screen before, button and all, and the focus fell back to the top of the page (blind test,
 *  2027-01-01). It lands on the module's question number or on the new page's name; a student who is already
 *  somewhere on the new screen stays there. */
export function useStageFocus(place: string | undefined) {
  const was = useRef(place);
  useEffect(() => {
    if (was.current === place) return;
    was.current = place;
    const now = document.activeElement;
    if (now && now !== document.body) return;
    const to = document.querySelector<HTMLElement>(
      place === "done" || place === "break" ? "h1[id]" : "[data-quiz-shell] [data-question-number]"
    );
    if (!to) return;
    to.tabIndex = -1;
    to.style.outline = "none";
    to.focus({ preventScroll: true });
  }, [place]);
}
