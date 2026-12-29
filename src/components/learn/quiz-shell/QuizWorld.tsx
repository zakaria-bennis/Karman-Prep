"use client";
// What is behind every quiz: the portal's own filmed world, with the question, the bars and the
// tools on frosted glass over it (founder, 2026-11-17: "keep the frosted background and drop the
// opaque colors"; 2026-12-23: a live place). Day or night follows `data-kp-mode` on the root, as in the
// portal; a signed-in page has it before it paints (portal-mode.ts), and on one that has not, this
// sets it from the student's kept choice (dark when none is kept) and takes it away again on leaving.
// One continuous world (founder, 2026-11-28): the place is the page's one place (lib/places/stage.ts), so
// a quiz opened over the portal, and each screen of an exam after the last, carries on at the same
// frame.
import { useLayoutEffect } from "react";
import PortalPlace from "@/components/portal/PortalPlace";
import "@/components/portal/portal.css";
import { keptMode } from "@/lib/themes/portal-mode";
import styles from "./quiz-shell.module.css";

export function QuizWorld() {
  // before the paint, or each screen that takes over from another shows a frame of day at night
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute("data-kp-mode")) return;
    // the student's own choice, kept by the portal; with none, dark (founder, 2026-11-18), never the
    // device's or the website's
    root.setAttribute("data-kp-mode", keptMode(window.location.pathname) ?? "dark");
    return () => root.removeAttribute("data-kp-mode");
  }, []);
  return (
    <div className={styles.world}>
      <PortalPlace />
    </div>
  );
}
