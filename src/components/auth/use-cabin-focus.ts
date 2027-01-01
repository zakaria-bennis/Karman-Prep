"use client";

// The keyboard and a screen reader on the sign-in pages. Clerk swaps a step for the next, or switches a button off
// while it works, and the focus went nowhere with it; and its word about a canceled Google or Microsoft stood on the
// page without being spoken, as did the same mistake made twice. Returns the words for the page to say.
import { useEffect, useState, type RefObject } from "react";

const CODE = "[autocomplete='one-time-code']";
const WRONG = ".cl-formFieldErrorText, .cl-otpCodeFieldErrorText";
const WAITING = ".cl-spinner, .cl-loading";
const OFFLINE = "You’re offline. Connect to the internet, then try again.";
const EMAIL = "Enter an email address, like name@example.com.";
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
      // Clerk sends its form a moment after the sixth digit has sent the code: that is still the same try
      busy = !!root.querySelector(WAITING);
    };
    /** The same words twice are two different ones to a screen reader. */
    const say = (words: string) => setSaid((was) => (was === words ? `${words}\u00a0` : words));
    let alert = "";
    let step = "";
    const look = () => {
      // what was said of the step before is not left for somebody reading down the next one
      const title = root.querySelector(".cl-headerTitle")?.textContent ?? "";
      if (title !== step) {
        step = title;
        delete root.dataset.short;
        setSaid("");
      }
      const now = root.querySelector(".cl-alert")?.textContent?.trim() ?? "";
      if (now !== alert) setSaid((alert = now));
      if (root.querySelector(WAITING)) busy = true;
      else if (busy) {
        busy = false;
        if (before && wrong() === before) say(before);
      }
      clearTimeout(wait);
      wait = setTimeout(back, 300);
    };
    root.addEventListener(
      "submit",
      (e) => {
        if (navigator.onLine) return ask();
        // Clerk would only put back what it said of the last try: that a good password is wrong
        e.preventDefault();
        e.stopImmediatePropagation();
        for (const el of root.querySelectorAll<HTMLElement>(WRONG))
          el.closest<HTMLElement>(".cl-formField")?.setAttribute("data-typed", "");
        say(OFFLINE);
      },
      on
    );
    // the browser's own words for a wrong address: "Please match the requested format."
    root.addEventListener(
      "invalid",
      (e) => {
        const el = e.target as HTMLInputElement;
        if (/emailAddress|identifier/.test(el.name) && el.value && !el.validity.customError)
          el.setCustomValidity(EMAIL);
      },
      on
    );
    root.addEventListener(
      "keydown",
      (e) => {
        const el = e.target as HTMLInputElement;
        if (e.key !== "Enter" || !el.matches(CODE) || el.value.length === 6) return;
        // drawn under the boxes too (cabin-fields.css), in place of what was said of the code before
        root.dataset.short = "";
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
        delete root.dataset.short;
        say("We sent a new code.");
      },
      on
    );
    root.addEventListener(
      "input",
      (e) => {
        const el = e.target as HTMLInputElement;
        if (el.validity?.customError) el.setCustomValidity("");
        if (!el.matches(CODE) || !el.value) return;
        delete root.dataset.short;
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
