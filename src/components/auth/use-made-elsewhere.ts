"use client";

// Get started, at the emailed code: the account was finished meanwhile on another device. No code can finish this
// sign-up any more, and Clerk's own form only empties the boxes, or answers in its own words ("You need to send a
// verification code before attempting to verify"). This sees it, so the page can offer the way in.
import { useEffect, useState, type RefObject } from "react";

const CODE = "input[autocomplete='one-time-code']";
const WRONG = ".cl-otpCodeFieldErrorText";
const OVER = /already been verified|need to send a verification code/i;
/** Clerk says what is wrong with a code a moment after its boxes are free again, and empties them after that. */
const SETTLES_MS = 2000;

export function useMadeElsewhere(within: RefObject<HTMLElement | null>, on: boolean): boolean {
  const [made, setMade] = useState(false);
  useEffect(() => {
    const root = within.current;
    if (!root || !on) return;
    let checking = false;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      const field = root.querySelector<HTMLInputElement>(CODE);
      if (!field) {
        clearTimeout(wait);
        checking = false;
        return setMade(false);
      }
      if (OVER.test(root.querySelector(".cl-alert")?.textContent ?? "")) return setMade(true);
      if (root.querySelector(".cl-otpCodeField.cl-loading, .cl-spinner")) {
        checking = true;
        clearTimeout(wait);
      } else if (checking) {
        checking = false;
        // emptied without a word about the code: it was not the code
        wait = setTimeout(() => {
          if (field.isConnected && !field.value && !root.querySelector(WRONG)) setMade(true);
        }, SETTLES_MS);
      }
    };
    const watch = new MutationObserver(look);
    watch.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      watch.disconnect();
      clearTimeout(wait);
    };
  }, [within, on]);
  return made;
}
