"use client";

// Lab (2026-12-09): ?bg=descent swaps the film for the endless descent (components/descent) and the home
// page's opening for "the number" (home/NumberOpening.tsx), for the founder to judge on the real pages. The
// choice lasts the visit (sessionStorage); ?bg=film goes back.
import { useEffect, useState } from "react";

const BG_KEY = "karman:lab-bg";

/** The lab's choice of background for this visit: the film unless ?bg=descent asked for the descent. */
export function useLabBackground(): "film" | "descent" {
  const [bg, setBg] = useState<"film" | "descent">("film");
  useEffect(() => {
    try {
      const asked = new URLSearchParams(location.search).get("bg");
      if (asked === "descent" || asked === "film") sessionStorage.setItem(BG_KEY, asked);
      if (sessionStorage.getItem(BG_KEY) === "descent") setBg("descent");
    } catch {}
  }, []);
  return bg;
}
