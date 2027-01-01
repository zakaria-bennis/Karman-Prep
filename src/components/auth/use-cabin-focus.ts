"use client";

// The keyboard and a screen reader on the sign-in pages. Clerk swaps a step for the next, or switches a button off
// while it works, and the focus went nowhere with it; and its word about a canceled Google or Microsoft stood on the
// page without being spoken, as did the same mistake made twice. Returns the words for the page to say.
import { useEffect, useState, type RefObject } from "react";

const CODE = "[autocomplete='one-time-code']";
const WRONG = ".cl-formFieldErrorText, .cl-otpCodeFieldErrorText";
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
    /** What stood there as it was sent again: Clerk says the same words a second time to nobody. */
    let before = "";
    let busy = false;
    const wrong = () => [...root.querySelectorAll(WRONG)].find(shown)?.textContent?.trim() ?? "";
    const ask = () => {
      before = wrong();
      busy = false;
    };
    /** The same words twice are two different ones to a screen reader. */
    const say = (words: string) => setSaid((was) => (was === words ? `${words}\u00a0` : words));
    let alert = "";
    const look = () => {
      const now = root.querySelector(".cl-alert")?.textContent?.trim() ?? "";
      if (now !== alert) setSaid((alert = now));
      if (root.querySelector(".cl-spinner, .cl-loading")) busy = true;
      else if (busy) {
        busy = false;
        if (before && wrong() === before) say(before);
      }
      clearTimeout(wait);
      wait = setTimeout(back, 300);
    };
    root.addEventListener("submit", ask, on);
    root.addEventListener(
      "keydown",
      (e) => {
        const el = e.target as HTMLInputElement;
        if (e.key === "Enter" && el.matches(CODE) && el.value.length < 6)
          say("Enter all 6 digits.");
      },
      on
    );
    // "Incorrect code" is about the last code, not the one just asked for
    root.addEventListener(
      "click",
      (e) => {
        if (!(e.target as HTMLElement).closest(".cl-formResendCodeLink")) return;
        // on our own box: Clerk draws the field anew with the new code
        root.dataset.newcode = "";
        say("We sent a new code.");
      },
      on
    );
    root.addEventListener(
      "input",
      (e) => {
        const el = e.target as HTMLInputElement;
        if (!el.matches(CODE) || !el.value) return;
        delete root.dataset.newcode;
        // the sixth digit sends it
        if (el.value.length === 6) ask();
      },
      on
    );
    const watch = new MutationObserver(look);
    watch.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "class"],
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
