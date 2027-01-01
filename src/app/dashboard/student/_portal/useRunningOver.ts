"use client";

// The sessions past their end that may still be held, so Join stays for them (lib/bookings/join-window.ts): until
// the tutor has ended one, which is asked every minute, and 15 minutes at most.
import { useEffect, useMemo, useState } from "react";
import { runsOver } from "@/lib/bookings/join-window";

const MIN = 60_000;

/** `ask` answers whether it was ended, and null when that is not known. It must be the same function at each draw. */
export function useRunningOver<T extends { id: string }>(
  sessions: readonly T[],
  endOf: (of: T) => number,
  now: number,
  ask: (of: T) => Promise<boolean | null>
): T[] {
  const over = sessions.filter((s) => runsOver(endOf(s), now));
  const ids = over.map((s) => s.id).join(" ");
  const [ended, setEnded] = useState<Record<string, boolean>>({});
  /** Over already when the page opened: not shown until it is known to go on, so Join never comes and goes. */
  const [before] = useState(() => new Set(over.map((s) => s.id)));
  const live = useMemo(() => over, [ids]); // eslint-disable-line react-hooks/exhaustive-deps -- by who they are
  useEffect(() => {
    if (!live.length) return;
    let here = true;
    const look = () =>
      live.forEach((s) =>
        ask(s)
          .catch(() => null)
          .then((is) => here && setEnded((was) => ({ ...was, [s.id]: was[s.id] || !!is })))
      );
    look();
    const timer = window.setInterval(
      () => document.visibilityState === "visible" && navigator.onLine && look(),
      MIN
    );
    return () => {
      here = false;
      window.clearInterval(timer);
    };
  }, [live, ask]);
  return over.filter((s) => ended[s.id] === false || (!(s.id in ended) && !before.has(s.id)));
}
