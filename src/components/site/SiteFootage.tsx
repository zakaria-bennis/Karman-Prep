"use client";

// The background of the home page and of every page in its world: the filmed descent (Footage.tsx). The
// home page flies all of it as the visitor scrolls, from space (or the upper air in light mode) down
// through the cloud into the valley; every other page rests in the valley (founder, 2026-12-09). The
// guided forms fly it themselves, one answer at a time (`drive="steps"`). It follows the page's light or
// dark switch. Reduced motion, or the footer's "Hold the painting still", holds it on still moments.
//
// Lab (2026-12-09): ?bg=descent swaps the film for the endless descent (components/descent), for the founder
// to judge on the real pages. The choice lasts the visit (sessionStorage); ?bg=film goes back.
import { useEffect, useState } from "react";
import Descent from "@/components/descent/Descent";
import Footage from "@/components/footage/Footage";
import { motionPaused } from "./live/motion";

const BG_KEY = "karman:lab-bg";

/** The lab's choice of background for this visit: the film unless ?bg=descent asked for the descent. */
function useLabBackground(): "film" | "descent" {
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

export default function SiteFootage({
  stay,
  drive = "scroll",
}: {
  stay: "journey" | "rest";
  drive?: "scroll" | "steps";
}) {
  useEffect(() => {
    const ks = document.getElementById("ks");
    if (!ks) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    // the page's films and drawings pause with the background (.still-motion), and the words take the
    // glow of the hour the film shows (painted.css)
    const mark = () => {
      ks.classList.toggle("still-motion", reduce.matches || motionPaused());
      ks.dataset.light = ks.dataset.mode === "light" ? "day" : "night";
    };
    mark();
    // a page's opening (HeroLab.tsx) waits for the background to begin; the film is already there
    const open = () => document.dispatchEvent(new Event("karman:opened"));
    if (ks.dataset.intro) open();
    const mode = new MutationObserver(mark);
    mode.observe(ks, { attributes: true, attributeFilter: ["data-mode"] });
    document.addEventListener("karman:motion", mark);
    document.addEventListener("karman:intro", open);
    reduce.addEventListener("change", mark);
    return () => {
      mode.disconnect();
      document.removeEventListener("karman:motion", mark);
      document.removeEventListener("karman:intro", open);
      reduce.removeEventListener("change", mark);
    };
  }, []);

  const bg = useLabBackground();
  if (bg === "descent") return <Descent isStill={motionPaused} />;

  return (
    <Footage
      mode="site"
      stay={stay}
      drive={drive}
      isStill={motionPaused}
      stillEvent="karman:motion"
    />
  );
}
