"use client";

// Mounted once by the layout of each page where somebody signs up or pays: on a touch screen it starts what keeps
// the field, its error and its button above the phone's keyboard (watch-keys.ts). That part loads after the page,
// so no page is heavier for it, and a laptop never fetches it.
import { useEffect } from "react";
import "./phone-keys.css";

export function PhoneKeys() {
  useEffect(() => {
    const view = window.visualViewport;
    // a laptop has no keyboard to draw: a window made shorter by hand is not one
    if (!view || !window.matchMedia("(pointer: coarse)").matches) return;
    const full = Math.max(view.height, window.innerHeight);
    const wide = view.width;
    let gone = false;
    let stop: (() => void) | undefined;
    import("./watch-keys").then(
      ({ watchKeys }) => {
        if (!gone) stop = watchKeys(view, full, wide);
      },
      // it did not arrive: the page works as it does without it
      () => {}
    );
    return () => {
      gone = true;
      stop?.();
    };
  }, []);
  return null;
}
