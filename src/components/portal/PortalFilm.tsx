"use client";

/*
 * The world behind every portal and every quiz: a slow filmed flight through real places, bright by
 * day and vivid by night (founder, 2026-12-18; lib/film). Day or night follows the portal's mode
 * (`data-kp-mode` on the root). The backdrop's own still picture (portal.css, .kp-film) is there
 * before any script runs and stays under Reduce motion; the film is laid over it once it plays, and
 * is carried from screen to screen so it never starts again in front of the student.
 */
import { useLayoutEffect, useRef } from "react";
import { showFilm } from "@/lib/film/stage";
import "./film-places.css";

export default function PortalFilm() {
  const host = useRef<HTMLDivElement>(null);
  // a layout effect, so the film is moved across before the next screen is painted
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    return showFilm(el);
  }, []);
  return <div ref={host} className="kp-backdrop kp-film" aria-hidden="true" />;
}
