"use client";

// The emailed code on the sign-in pages is checked by Clerk's own form the moment its last digit is typed. When the
// connection drops right then, that form waits for good: its buttons are off, and it even says "Success". This sees
// it, so the page can say what happened and offer a way on. Waiting in line for a busy sign-in service
// (lib/auth/in-line.ts) does not count, and with no connection the wait is over five times as fast.
import { useEffect, useState, type RefObject } from "react";
import { inLineNow } from "@/lib/auth/in-line";

const PATIENCE_MS = 20_000;
const LOOK_MS = 500;
const CHECKING = ".cl-otpCodeField.cl-loading";

export function useCutOff(within: RefObject<HTMLElement | null>): boolean {
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const root = within.current;
    if (!root) return;
    let waited = 0;
    let look: ReturnType<typeof setInterval> | undefined;
    const over = () => {
      clearInterval(look);
      look = undefined;
      waited = 0;
      setCut(false);
    };
    const check = () => {
      if (!root.querySelector(CHECKING)) return look === undefined ? undefined : over();
      look ??= setInterval(() => {
        if (!root.querySelector(CHECKING)) return over();
        if (!inLineNow()) waited += navigator.onLine ? LOOK_MS : 5 * LOOK_MS;
        if (waited >= PATIENCE_MS) setCut(true);
      }, LOOK_MS);
    };
    const watch = new MutationObserver(check);
    watch.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => {
      watch.disconnect();
      clearInterval(look);
    };
  }, [within]);
  return cut;
}
