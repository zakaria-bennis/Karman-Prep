"use client";

// The background of every page in the home page's world but the home page itself: the filmed descent
// (Footage.tsx). Each page rests in the valley (founder, 2026-12-09); the guided forms fly it themselves,
// one answer at a time (`drive="steps"`). The home page flies its drawn valley instead (home/HomeValley.tsx,
// founder, 2026-12-11). It follows the page's light or
// dark switch. Reduced motion, or the footer's "Hold the painting still", holds it on still moments.
import { useEffect } from "react";
import Footage from "@/components/footage/Footage";
import { motionPaused } from "./live/motion";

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
