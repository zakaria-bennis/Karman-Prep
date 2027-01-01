"use client";
// The keyboard keeps its place when what it stood on goes away: a row taken off, a button switched off once
// its work is saved, a page that turns into the next. The browser would send it to the top of the document.
import { useEffect, type RefObject } from "react";

/** Focuses the nearest of these still on the page: in a sheet the button marked first, and where the whole page
 *  is new, its name. */
export function focusNear(path: readonly Element[]) {
  const box = path.find((x): x is HTMLElement => x instanceof HTMLElement && x.isConnected);
  const to = box?.querySelector<HTMLElement>("[data-first]:not(:disabled), h1") ?? box;
  if (!to) return;
  if (to.tabIndex < 0) to.tabIndex = -1;
  to.focus({ preventScroll: true });
}

/** What holds an element, the nearest first. */
export function around(x: Element | null): Element[] {
  const path: Element[] = [];
  for (let at = x?.parentElement; at; at = at.parentElement) path.push(at);
  return path;
}

/** The address whose frame was drawn last in this tab. */
let drawn: string | null = null;

/** The board has a frame of its own, so going to it and back takes the whole page away, and the keyboard with it:
 *  it goes to what came in its place. The first page of a visit leaves it where the browser does. */
export function useFocusOnArrival(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const now = document.activeElement;
    const from = drawn;
    drawn = window.location.pathname;
    if (from !== null && from !== drawn && box.current && (!now || now === document.body))
      focusNear([box.current]);
  }, [box]);
}

export function useKeepFocus() {
  useEffect(() => {
    let last: Element | null = null;
    let path: Element[] = [];
    let frame = 0;
    const seen = (e: FocusEvent) => {
      last = e.target as Element;
      path = around(last);
    };
    const look = () => {
      frame = 0;
      const now = document.activeElement;
      if (!last || (now && now !== document.body && now !== last)) return;
      if (last.isConnected && !last.matches(":disabled")) return;
      last = null;
      focusNear(path);
    };
    const watch = new MutationObserver(() => {
      if (!frame) frame = window.requestAnimationFrame(look);
    });
    // a press elsewhere on the page lets go of it on purpose
    const left = (e: PointerEvent) => {
      if (last && !last.contains(e.target as Node)) last = null;
    };
    document.addEventListener("focusin", seen);
    document.addEventListener("pointerdown", left, true);
    watch.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    return () => {
      document.removeEventListener("focusin", seen);
      document.removeEventListener("pointerdown", left, true);
      watch.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);
}
