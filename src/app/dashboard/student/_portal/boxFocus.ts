// A box over the page has the keyboard while it is open: it is named as it opens, Tab stays inside it, and the
// focus is back on what opened it once it is gone.
import { useEffect, type RefObject } from "react";

const CONTROLS =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), iframe";

/** `box`: the piece with role="dialog". It starts on the control marked data-start, or on the box itself, which
 *  is no control and wears no ring. */
export function useBoxFocus(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const from = document.activeElement;
    el.tabIndex = -1;
    el.style.outline = "none";
    (el.querySelector<HTMLElement>("[data-start]") ?? el).focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const all = [...el.querySelectorAll<HTMLElement>(CONTROLS)].filter(
        (x) => x.tabIndex >= 0 && !x.closest("[hidden]")
      );
      if (!all.length) return;
      const at = document.activeElement;
      const out = at === el || !el.contains(at);
      if (e.shiftKey ? out || at === all[0] : !el.contains(at) || at === all[all.length - 1]) {
        e.preventDefault();
        all[e.shiftKey ? all.length - 1 : 0].focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      if (from instanceof HTMLElement) from.focus({ preventScroll: true });
    };
  }, [box]);
}
