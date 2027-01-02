"use client";

// What the keyboard does in a window that lies over the page (a sheet, a dialog): it starts inside, Tab goes round
// inside it, Escape closes the one on top, and what opened it has the focus again when it has closed (DESIGN.md 16).
// The box itself takes the focus, not its first button: nothing is pressed by accident, no ring shows after a click,
// and an iPad raises no keyboard for a field. One that wants to start elsewhere marks it `data-first`.
import { useEffect, useRef, type RefObject } from "react";

const PRESSED =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']";

/** The windows open now, the top one last: only that one hears the keys. */
const open: object[] = [];

/** `inside`: anything inside the box that has role="dialog". Used by what is drawn only while the box is open. */
export function useWindowKeys(inside: RefObject<Element | null>, onClose: () => void) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const box = inside.current?.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]');
    if (!box) return;
    const me = {};
    open.push(me);
    const before = document.activeElement as HTMLElement | null;
    if (!box.hasAttribute("tabindex")) box.tabIndex = -1;
    if (!box.contains(before))
      (box.querySelector<HTMLElement>("[data-first]") ?? box).focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (open.at(-1) !== me || e.defaultPrevented) return;
      if (e.key === "Escape") {
        e.preventDefault();
        return close.current();
      }
      if (e.key !== "Tab") return;
      const all = [...box.querySelectorAll<HTMLElement>(PRESSED)].filter(
        (el) => el.tabIndex >= 0 && el.getClientRects().length > 0
      );
      const at = document.activeElement;
      const out = !box.contains(at) || at === box;
      const end = e.shiftKey ? all[0] : all.at(-1);
      if (all.length && !out && at !== end) return;
      e.preventDefault();
      (e.shiftKey ? all.at(-1) : all[0])?.focus();
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      open.splice(open.indexOf(me), 1);
      // not when the person has gone on to something else already
      const at = document.activeElement;
      if (before?.isConnected && (!at || at === document.body || box.contains(at)))
        before.focus({ preventScroll: true });
    };
  }, [inside]);
}
