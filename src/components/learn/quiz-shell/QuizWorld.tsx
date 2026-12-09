"use client";
// What is behind every quiz: the portal's own world, the filmed valley at rest (PortalFootage), with the
// question, the bars and the tools on frosted glass over it (founder, 2026-11-17: "keep the frosted
// background and drop the opaque colors"). One continuous world (founder, 2026-11-28): every screen of a
// quiz, and the portal behind it, shows the same frame, so nothing changes between them.
// The portal's light or dark choice is still set here for the quiz's own glass: a signed-in page has it
// before it paints (portal-mode.ts), and on one that has not, this sets it from the student's kept choice
// (dark when none is kept) and takes it away again on leaving.
import { useEffect } from "react";
import PortalFootage from "@/components/portal/PortalFootage";
import "@/components/portal/portal.css";
import { keptMode } from "@/lib/themes/portal-mode";
import styles from "./quiz-shell.module.css";

export function QuizWorld() {
  useEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute("data-kp-mode")) return;
    // the student's own choice, kept by the portal; with none, dark (founder, 2026-11-18), never the
    // device's or the website's
    root.setAttribute("data-kp-mode", keptMode(window.location.pathname) ?? "dark");
    return () => root.removeAttribute("data-kp-mode");
  }, []);
  return (
    <div className={styles.world}>
      {/* in front of the portal's own stage, which stops drifting while the quiz is up */}
      <PortalFootage layer="front" />
    </div>
  );
}
