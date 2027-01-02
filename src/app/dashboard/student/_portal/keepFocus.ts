// The keyboard's place in the portal. Two ways it got lost: a window over the page let Tab walk out of it, to
// buttons nobody could see under the blur, and a press that drew the page anew took the pressed button away, so the
// focus fell on nothing and the next Tab started somewhere else.
import { useEffect, type RefObject } from "react";
import { watchTaps } from "./secondTap";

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

/** Choices said as radio buttons answer the arrows, as those do everywhere: the focus goes to the next one, and Enter or
 *  Space picks it (a pick can save at once, so going past one never does). */
export function arrowRadios(e: KeyboardEvent) {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  const at = document.activeElement;
  if (!by || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || at?.tagName !== "BUTTON")
    return;
  const all = [
    ...(at.closest('[role="radiogroup"]')?.querySelectorAll<HTMLElement>('[role="radio"]') ?? []),
  ].filter((el) => !el.matches(":disabled"));
  const i = all.indexOf(at as HTMLElement);
  if (i < 0) return;
  e.preventDefault();
  all[(i + by + all.length) % all.length].focus();
}

/** Whether the last thing pressed was a key: a finger or a mouse has no place to lose, and would only see a ring
 *  appear round the page's name. */
let byKey = false;
export const usesKeys = () => byKey;
const pressed = (e: Event) => {
  byKey = e.type === "keydown";
};
const lost = () => !document.activeElement || document.activeElement === document.body;

/** If the focus has fallen on nothing, it goes to this element (a heading), which no Tab stops at by itself. */
export function catchFocus(el: HTMLElement | null | undefined) {
  if (!el || !byKey || !lost()) return;
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}

/** The same for a control: the button that was pressed is gone, or can no longer be pressed, and the keyboard goes on from
 *  this one. Looked at once the page has drawn what the press did. */
export function passFocus(to: () => HTMLElement | null | undefined) {
  if (!byKey) return;
  requestAnimationFrame(() => {
    if (lost() || document.activeElement?.matches(":disabled, [inert] *"))
      to()?.focus({ preventScroll: true });
  });
}

/** The name page.tsx gives every page of the portal. */
export const SERVER_NAME = "Your portal";

/** Follows both for the whole portal. `place` changes with the page shown; its heading takes a focus that is lost, and
 *  names the tab: every page was called "Your portal", so a screen reader heard no page come. */
export function useKeepFocus(shell: RefObject<HTMLElement | null>, place: string) {
  useEffect(() => {
    const heading = () => shell.current?.querySelector<HTMLElement>("main h1") ?? null;
    let waits: ReturnType<typeof setTimeout>[] = [];
    // a key that closed a window or left a quiz took the pressed button away with it: looked at once what it did is over
    const watch = () => {
      waits.forEach(clearTimeout);
      waits = lost()
        ? []
        : [700, 1600].map((ms) =>
            setTimeout(() => {
              const over = document.querySelector('[aria-modal="true"], dialog[open]');
              if (!over && !document.documentElement.hasAttribute("data-quiz-up"))
                catchFocus(heading());
            }, ms)
          );
    };
    document.addEventListener("keydown", watch, true);
    return () => {
      waits.forEach(clearTimeout);
      document.removeEventListener("keydown", watch, true);
    };
  }, [shell]);
  useEffect(() => {
    document.addEventListener("keydown", keepTab);
    document.addEventListener("keydown", arrowRadios);
    document.addEventListener("keydown", pressed, true);
    document.addEventListener("pointerdown", pressed, true);
    return () => {
      document.removeEventListener("keydown", keepTab);
      document.removeEventListener("keydown", arrowRadios);
      document.removeEventListener("keydown", pressed, true);
      document.removeEventListener("pointerdown", pressed, true);
    };
  }, []);
  useEffect(watchTaps, []);
  useEffect(() => {
    const name = () => {
      const title = shell.current?.querySelector<HTMLElement>("main h1");
      if (title?.textContent) document.title = `${title.textContent} | Karman`;
      return title;
    };
    // named as it comes: the router reads the tab's name aloud right after, and said the page before
    name();
    // the server's own name for the portal comes later than the page on a first visit, and again after a save: the
    // page's goes back over it
    const again = new MutationObserver(() => {
      if (document.title.startsWith(SERVER_NAME)) name();
    });
    again.observe(document.head, { childList: true, subtree: true, characterData: true });
    // after the page that came has taken the focus itself, if it does (a skill come back to, a window's button)
    const later = setTimeout(() => {
      catchFocus(name());
    }, 400);
    return () => {
      again.disconnect();
      clearTimeout(later);
    };
  }, [shell, place]);
}
