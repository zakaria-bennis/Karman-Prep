"use client";

// Said after a page emptied itself because its account signed out in another tab (lib/auth/whose.ts): on a shared
// computer what was typed must go, but whoever typed it should not wonder where it went. It wears the connection
// pill's look (ConnectionNotice.tsx, which carries the styles) and leaves by itself, a while after somebody is back: the
// page empties while they are still in the other tab.
import { useEffect, useState } from "react";
import { CLEARED } from "@/lib/auth/cleared";

const SHOWN_MS = 8000;
const BACK = ["pointermove", "pointerdown", "keydown"];

export function ClearedNotice() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let leave = 0;
    // a moment later than the page, so a screen reader hears it change
    const arrive = window.setTimeout(() => {
      try {
        if (!sessionStorage.getItem(CLEARED)) return;
        sessionStorage.removeItem(CLEARED);
        // the sign-out ended on the home page: "this form" is not on it
        if (location.pathname === "/") return;
      } catch {
        return;
      }
      setShown(true);
      for (const sign of BACK) addEventListener(sign, back, { passive: true });
    }, 600);
    const back = () => {
      if (!leave) leave = window.setTimeout(() => setShown(false), SHOWN_MS);
    };
    return () => {
      for (const sign of BACK) removeEventListener(sign, back);
      window.clearTimeout(arrive);
      window.clearTimeout(leave);
    };
  }, []);
  return (
    <div className="kp-conn" role="status" data-show={shown ? "" : undefined}>
      {shown ? "You’re signed out, so this form was cleared" : null}
    </div>
  );
}
