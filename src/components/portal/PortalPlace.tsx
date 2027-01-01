"use client";

/*
 * The world behind every portal and every quiz: one real place a day, alive, by day and by night (founder,
 * 2026-12-23; lib/places). Day or night follows the portal's mode (`data-kp-mode` on the root). The backdrop's
 * own still picture (places.css) is there before any script runs and stays under Reduce motion; the live place
 * is laid over it once it draws, and is carried from screen to screen so it never starts again in front of the
 * student.
 */
import { useLayoutEffect, useRef } from "react";
import { EarlyFaces } from "@/components/shared/EarlyFaces";
import { showPlace } from "@/lib/places/stage";
import "./places.css";

export default function PortalPlace() {
  const host = useRef<HTMLDivElement>(null);
  // a layout effect, so the place is moved across before the next screen is painted
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    return showPlace(el);
  }, []);
  return (
    <>
      {/* the portals' two faces, asked for here because every portal, quiz and exam draws this */}
      <EarlyFaces faces={["hanken", "heading"]} />
      <div ref={host} className="kp-backdrop kp-place" aria-hidden="true" />
    </>
  );
}
