"use client";
// What is behind every quiz: the portal's own live landscape, with the question, the bars and
// the tools on frosted glass over it (founder, 2026-11-17: "keep the frosted background and drop
// the opaque colors"). It is the same endless world the portal flies, and picks up where the tab
// left off. Day or night follows `data-kp-mode` on the root, as in the portal; a signed-in page has it
// before it paints (portal-mode.ts), and on one that has not, this sets it from the student's kept
// choice (dark when none is kept) and takes it away again on leaving.
// One continuous world (founder, 2026-11-28): one screen hands its live landscape to the next
// (PortalFlight's `carry`), and a page opened from another page of the world shows the last
// picture (lib/flight/carry.ts) until its own landscape is up.
import { useEffect, useSyncExternalStore } from "react";
import PortalFlight from "@/components/portal/PortalFlight";
import "@/components/portal/portal.css";
import { keptMode } from "@/lib/themes/portal-mode";
import styles from "./quiz-shell.module.css";

const never = () => () => {};

export function QuizWorld() {
  // drawn in a browser that can say whether it is day or night: after hydration on a page's first
  // load, and at once when one screen follows another, so the landscape is carried across
  const ready = useSyncExternalStore(
    never,
    () => typeof window.matchMedia === "function",
    () => false
  );
  useEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute("data-kp-mode")) return;
    // the student's own choice, kept by the portal; with none, dark (founder, 2026-11-18), never the
    // device's or the website's
    root.setAttribute("data-kp-mode", keptMode(window.location.pathname) ?? "dark");
    return () => root.removeAttribute("data-kp-mode");
  }, []);
  return (
    <div className={styles.world} data-quiz-world>
      {ready && <PortalFlight world carry />}
    </div>
  );
}
