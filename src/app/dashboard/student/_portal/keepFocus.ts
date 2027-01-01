// The keyboard's place in the portal. Two ways it got lost: a window over the page let Tab walk out of it, to
// buttons nobody could see under the blur, and a press that drew the page anew took the pressed button away, so the
// focus fell on nothing and the next Tab started somewhere else.
import { useEffect, type RefObject } from "react";

const REACH =
  'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])';

/** Inside a window over the page, Tab goes around in it. */
export function keepTab(e: KeyboardEvent) {
  if (e.key !== "Tab" || e.defaultPrevented) return;
  const open = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter(
    (el) => !el.closest("[inert]") && !(el instanceof HTMLDialogElement)
  );
  const at = document.activeElement;
  const top = open.findLast((el) => el.contains(at)) ?? open.at(-1);
  if (!top) return;
  const all = [...top.querySelectorAll<HTMLElement>(REACH)].filter(
    (el) => el.tabIndex >= 0 && !el.closest("[inert]") && el.checkVisibility?.() !== false
  );
  const [first, last] = [all[0], all.at(-1)];
  if (!first || !last) return;
  const out = !top.contains(at);
  if (e.shiftKey ? out || at === first : out || at === last) {
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  }
}

/** Whether the last thing pressed was a key: a finger or a mouse has no place to lose, and would only see a ring
 *  appear round the page's name. */
let byKey = false;
const pressed = (e: Event) => {
  byKey = e.type === "keydown";
};

/** If the focus has fallen on nothing, it goes to this element (a heading), which no Tab stops at by itself. */
export function catchFocus(el: HTMLElement | null | undefined) {
  if (!el || !byKey || (document.activeElement && document.activeElement !== document.body)) return;
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

/** Follows both for the whole portal. `place` changes with the page shown; its heading takes a focus that is lost. */
export function useKeepFocus(shell: RefObject<HTMLElement | null>, place: string) {
  useEffect(() => {
    document.addEventListener("keydown", keepTab);
    document.addEventListener("keydown", pressed, true);
    document.addEventListener("pointerdown", pressed, true);
    return () => {
      document.removeEventListener("keydown", keepTab);
      document.removeEventListener("keydown", pressed, true);
      document.removeEventListener("pointerdown", pressed, true);
    };
  }, []);
  useEffect(() => {
    // after the page that came has taken the focus itself, if it does (a skill come back to, a window's button)
    const later = setTimeout(
      () => catchFocus(shell.current?.querySelector<HTMLElement>("main h1") ?? null),
      400
    );
    return () => clearTimeout(later);
  }, [shell, place]);
}
