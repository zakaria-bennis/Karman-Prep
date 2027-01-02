"use client";

// Whether the screen has room for two things side by side: a list and what is open from it, or the panes of Rewards.
// Its width decides, never what it is pressed with: a wide iPad has the room a computer has (founder, 2027-01-02). The
// same words stand in the CSS (chat, settings and rewards.module.css), so the page is laid out before any script runs.
import { useCallback, useSyncExternalStore } from "react";

/** A list beside what is open from it. A phone on its side is as wide as some tablets, and far too low. */
export const TWO_PANES = "(min-width: 960px), (min-width: 840px) and (min-height: 540px)";
/** Three panes, or two rows of them. */
export const MORE_PANES = "(min-width: 960px)";

/** Null while it is not known: the server's page, and the render that takes it over (useShellEffects.ts, useRailNow). */
export function useRoom(words: string): boolean | null {
  const listen = useCallback(
    (tell: () => void) => {
      if (typeof matchMedia !== "function") return () => undefined;
      const m = matchMedia(words);
      m.addEventListener("change", tell);
      return () => m.removeEventListener("change", tell);
    },
    [words]
  );
  return useSyncExternalStore(
    listen,
    () => typeof matchMedia === "function" && matchMedia(words).matches,
    () => null
  );
}
