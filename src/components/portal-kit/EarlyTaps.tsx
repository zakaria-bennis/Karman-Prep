"use client";
// Keeps a tap made before the page's code has come, and answers it as soon as it has (lib/perf/early-taps.ts).
// It stands first inside a portal's root.
import { useEffect } from "react";
import { EARLY_TAPS_BOOT } from "@/lib/perf/early-taps";
import { useServerPass } from "./KeptModeScript";

export function EarlyTaps() {
  const serverPass = useServerPass();
  useEffect(() => {
    window.__kpAwake = true;
    window.__kpTaps?.live();
  }, []);
  return serverPass ? <script dangerouslySetInnerHTML={{ __html: EARLY_TAPS_BOOT }} /> : null;
}
