"use client";

// The free call's open days and times, in the visitor's own time zone (a booked call keeps the one it was booked
// in). The zone and the taken times are only known once the page is up; until then the days read as Central.
import { useCallback, useEffect, useMemo, useState } from "react";
import { takenCallTimes } from "@/app/(site)/call-actions";
import { callDays, callTimes, clash, deviceZone, placeIn } from "@/lib/calls/times";

export function useCallDays(today: string, own: number | null = null, kept = "") {
  const [zone, setZone] = useState(kept);
  const [taken, setTaken] = useState<number[]>([]);
  const [shown, setShown] = useState("");
  const [picked, setPicked] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const times = await takenCallTimes().catch(() => null);
    // a family moving a call does not stand in its own way
    if (times) setTaken(times.filter((t) => t !== own));
  }, [own]);
  useEffect(() => {
    setZone(kept || deviceZone());
    void refresh();
  }, [refresh, kept]);

  const times = useMemo(() => callTimes(today), [today]);
  const days = useMemo(() => callDays(times, taken, zone), [times, taken, zone]);
  // a time somebody else took meanwhile is no longer picked
  const at =
    picked !== null && times.includes(picked) && !taken.some((t) => clash(t, picked))
      ? picked
      : null;
  const day =
    (picked !== null && times.includes(picked) ? placeIn(picked, zone).day : "") ||
    (days.some((d) => d.key === shown) ? shown : "") ||
    (days.find((d) => d.open.length)?.key ?? days[0].key);
  return {
    zone,
    days,
    day,
    at,
    show: (key: string) => {
      setShown(key);
      setPicked(null);
    },
    pick: setPicked,
    refresh,
  };
}
