"use client";

// The one small thing a parent can do on a day with work waiting: a text to their child, from the parent's
// own phone. The share sheet opens with the words written and the way in; where there is none (most
// computers) the words are copied. Nothing is sent by us.
import { useCallback } from "react";
import { howLong } from "@/lib/study-plan/summary";
import { useParent } from "./context";

export function useRemind(name: string, minutes: number) {
  const { say } = useParent();
  return useCallback(async () => {
    const url = `${window.location.origin}/dashboard/student`;
    const text = `Your SAT practice for today is ready. It takes about ${howLong(minutes)}.`;
    try {
      if (typeof navigator.share === "function") return await navigator.share({ text, url });
      await navigator.clipboard.writeText(`${text} ${url}`);
      say(`Copied. Paste it in a text to ${name}.`);
    } catch (error) {
      // the share sheet was closed: nothing went wrong
      if ((error as Error)?.name === "AbortError") return;
      say("That didn't copy. Try again.", false);
    }
  }, [name, minutes, say]);
}
