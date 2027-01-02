"use client";

// Tells the strip it stands in when rows go by under it, so that its glass thickens (wide.module.css, `data-over`).
import { useEffect, useRef } from "react";

/** Where the strip stops, from the window's top: `top` of `.strip`, and a hair for a screen of half pixels. */
const STOPS = 12.5;

export function StripOver() {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const strip = here.current?.parentElement;
    if (!strip) return;
    const look = () =>
      strip.toggleAttribute(
        "data-over",
        window.scrollY > 0 && strip.getBoundingClientRect().top <= STOPS
      );
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, []);
  return <span ref={here} hidden />;
}
