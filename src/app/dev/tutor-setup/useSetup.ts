"use client";

// The made-up answers behind the setup. Each step looks for a moment, then checks itself off; one Zoom setting
// is off the first time.
import { useEffect, useState } from "react";
import type { Cal } from "./model";
import { OFF, STEPS, type At, type Off } from "./setup-steps";

type Place = "zoom" | "calendar" | Cal | "done";

export function useSetup(at: At, off: Off) {
  const missing = OFF.indexOf(off) + 1;
  const [place, setPlace] = useState<Place>(at === "checking" || at === "fix" ? "zoom" : at);
  /** How many steps here are done. */
  const [n, setN] = useState(at === "checking" ? 2 : at === "fix" ? missing : 0);
  const [looking, setLooking] = useState(at === "checking");
  // a picture of the checking stands still; pressed, it goes on
  const [going, setGoing] = useState(false);
  const [mended, setMended] = useState(false);
  const [zoom, setZoom] = useState(at === "done");
  const [cal, setCal] = useState<Cal | null>(at === "done" ? "google" : null);

  useEffect(() => {
    if (!looking || !going || place === "calendar" || place === "done") return;
    const all = STEPS[place].steps.length;
    const wait = setTimeout(
      () => {
        if (n < all) {
          setN(n + 1);
          if (place === "zoom" && n + 1 === missing && !mended) setLooking(false);
          return;
        }
        setLooking(false);
        setN(0);
        if (place === "zoom") setZoom(true);
        else setCal(place);
        setPlace(place === "zoom" ? "calendar" : "done");
      },
      n < all ? 800 : 1000
    );
    return () => clearTimeout(wait);
  }, [looking, going, place, n, missing, mended]);

  const go = (to: Place) => {
    setLooking(false);
    setN(0);
    setPlace(to);
  };
  return {
    place,
    n,
    looking,
    zoom,
    cal,
    press: () => {
      if (place === "zoom" && n === missing) setMended(true);
      setGoing(true);
      setLooking(true);
    },
    choose: go,
    skip: () => go(place === "zoom" ? "calendar" : "done"),
  };
}
