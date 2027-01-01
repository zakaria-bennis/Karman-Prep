"use client";
import { useEffect, type RefObject } from "react";

/** A page that takes the place of the one before, its button and all: the keyboard and a screen reader go on at its
 *  title, not at the top of the document (blind test, 2027-01-01). `on`: the page is the one in sight. */
export function useFocusTitle(title: RefObject<HTMLElement | null>, on = true) {
  useEffect(() => {
    const to = title.current;
    if (!on || !to) return;
    to.tabIndex = -1;
    to.style.outline = "none";
    to.focus({ preventScroll: true });
  }, [title, on]);
}
