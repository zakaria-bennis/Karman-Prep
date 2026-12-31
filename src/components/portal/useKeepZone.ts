"use client";
import { useEffect, useRef } from "react";
import { keepZoneAction } from "@/lib/portal/keep-zone";

/** The account follows the time zone of the device its owner is on: asked of the browser when a portal opens and when
 *  it is come back to, and sent only when it is not the one kept. `who` is whose portal it is, null on a design page. */
export function useKeepZone(
  who: string | null | undefined,
  kept: string | null | undefined,
  onMoved?: (zone: string) => void
) {
  const told = useRef(kept);
  const moved = useRef(onMoved);
  useEffect(() => {
    moved.current = onMoved;
  });
  useEffect(() => {
    if (!who) return;
    const look = () => {
      if (document.visibilityState !== "visible") return;
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!zone || zone === told.current) return;
      const before = told.current;
      told.current = zone;
      keepZoneAction(zone).then(
        (r) => r.ok && moved.current?.(zone),
        // not reached: the next look tries again
        () => (told.current = before)
      );
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, [who]);
}

/** For a portal's page: draws nothing. */
export function KeepZone({ who, kept }: { who: string; kept: string | null }) {
  useKeepZone(who, kept);
  return null;
}
