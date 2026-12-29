"use client";

// Whether an outside tutor's session fits at the time picked, asked a moment after it is picked: null, or why
// not. The last answer stays until the next one comes, so the reason and the button don't flicker while a time
// is typed. Saving asks again, in the database, so an answer that never comes stops nothing it shouldn't.
import { useEffect, useState } from "react";
import { actionOwnSessionFits } from "./own-session-actions";

/** The clock the browser shows. */
export const zoneHere = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function useFits(ask: Parameters<typeof actionOwnSessionFits>[0] | null): string | null {
  const [why, setWhy] = useState<string | null>(null);
  const key = ask && JSON.stringify(ask);
  useEffect(() => {
    if (!key) return;
    let on = true;
    const timer = window.setTimeout(() => {
      actionOwnSessionFits(JSON.parse(key))
        .catch(() => null)
        .then((r) => on && setWhy(r));
    }, 250);
    return () => {
      on = false;
      window.clearTimeout(timer);
    };
  }, [key]);
  return key ? why : null;
}
