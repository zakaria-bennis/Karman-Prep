"use client";

// The keyboard and a screen reader on the sign-in pages. Clerk swaps a step for the next, or switches a button off
// while it works, and the focus went nowhere with it; and its word about a canceled Google or Microsoft stood on the
// page without being spoken. Returns that word, for the page to say.
import { useEffect, useState, type RefObject } from "react";

const shown = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLElement && el.getClientRects().length > 0;
/** Where somebody goes on: the field to put right, else the first one, else the step's title. */
const onward = (root: HTMLElement) =>
  [
    ...root.querySelectorAll('input[aria-invalid="true"]'),
    ...root.querySelectorAll(".cl-form input, input[autocomplete='one-time-code']"),
    ...root.querySelectorAll(".cl-headerTitle, .cl-main button"),
  ].find(shown);

export function useCabinFocus(form: RefObject<HTMLElement | null>): string {
  const [said, setSaid] = useState("");
  useEffect(() => {
    const root = form.current;
    if (!root) return;
    const ac = new AbortController();
    const on = { signal: ac.signal, capture: true };
    let keys = false;
    /** The focus was in the form, and nobody has put it elsewhere since. */
    let ours = false;
    let wait: ReturnType<typeof setTimeout> | undefined;
    addEventListener("keydown", () => void (keys = true), on);
    addEventListener("pointerdown", () => void (keys = false), on);
    document.addEventListener("focusin", (e) => void (ours = root.contains(e.target as Node)), on);
    const back = () => {
      if (!keys || !ours || document.activeElement !== document.body) return;
      const to = onward(root);
      if (to && !to.matches("input, button")) to.tabIndex = -1;
      to?.focus();
    };
    const look = () => {
      setSaid(root.querySelector(".cl-alert")?.textContent?.trim() ?? "");
      clearTimeout(wait);
      wait = setTimeout(back, 300);
    };
    // "Incorrect code" is about the last code, not the one just asked for
    root.addEventListener(
      "click",
      (e) => {
        if (!(e.target as HTMLElement).closest(".cl-formResendCodeLink")) return;
        const wrong = root.querySelector(".cl-formFieldErrorText")?.parentElement;
        if (wrong) wrong.dataset.typed = "";
      },
      on
    );
    root.addEventListener(
      "input",
      (e) => {
        if ((e.target as HTMLElement).matches("[autocomplete='one-time-code']"))
          root
            .querySelectorAll<HTMLElement>("[data-typed]")
            .forEach((el) => delete el.dataset.typed);
      },
      on
    );
    const watch = new MutationObserver(look);
    watch.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
    look();
    return () => {
      ac.abort();
      watch.disconnect();
      clearTimeout(wait);
    };
  }, [form]);
  return said;
}
