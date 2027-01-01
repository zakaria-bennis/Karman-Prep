"use client";

// Said after a page emptied itself because its account signed out in another tab (lib/auth/whose.ts): on a shared
// computer what was typed must go, but whoever typed it should not wonder where it went. It wears the connection
// pill's look (ConnectionNotice.tsx, which carries the styles) and leaves by itself.
import { useEffect, useState } from "react";
import { CLEARED } from "@/lib/auth/cleared";

const SHOWN_MS = 8000;

export function ClearedNotice() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    let leave = 0;
    // a moment later than the page, so a screen reader hears it change
    const arrive = window.setTimeout(() => {
      try {
        if (!sessionStorage.getItem(CLEARED)) return;
        sessionStorage.removeItem(CLEARED);
      } catch {
        return;
      }
      setShown(true);
      leave = window.setTimeout(() => setShown(false), SHOWN_MS);
    }, 600);
    return () => {
      window.clearTimeout(arrive);
      window.clearTimeout(leave);
    };
  }, []);
  return (
    <div className="kp-conn" role="status" data-show={shown ? "" : undefined}>
      {shown ? "You signed out, so this form was cleared" : null}
    </div>
  );
}
