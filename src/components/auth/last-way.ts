"use client";

// The way someone signed in last time, for the "Last used" badge (founder, 2026-12-31). Clerk remembers it for this
// browser, but its script takes a second or so to come. So the answer is also kept here, as one word: the badge is
// then there at once, and the buttons do not change places under a finger when Clerk's own form arrives.
import { useEffect, useState } from "react";
import { useClerk } from "@clerk/nextjs";

export type LastWay = "google" | "microsoft" | "email";
export const LAST_WAY_KEY = "karman:last-way";
export const LAST_USED = "Last used";

const EMAIL_WAYS = ["email_address", "email_code", "email_link", "password"];

/** Clerk's name for the way in, as one of ours. Null for one these pages do not offer. */
export function lastWayOf(strategy: string | null | undefined): LastWay | null {
  if (strategy === "oauth_google") return "google";
  if (strategy === "oauth_microsoft") return "microsoft";
  return strategy && EMAIL_WAYS.includes(strategy) ? "email" : null;
}

function kept(): LastWay | null {
  try {
    const way = localStorage.getItem(LAST_WAY_KEY);
    return way === "google" || way === "microsoft" || way === "email" ? way : null;
  } catch {
    return null; // storage is switched off
  }
}

function keep(way: LastWay | null) {
  try {
    if (way) localStorage.setItem(LAST_WAY_KEY, way);
    else localStorage.removeItem(LAST_WAY_KEY);
  } catch {
    // storage is switched off: the badge waits for Clerk each time
  }
}

/** Null until known, and for a first visit. */
export function useLastWay(): LastWay | null {
  const clerk = useClerk();
  const [way, setWay] = useState<LastWay | null>(null);
  useEffect(() => {
    setWay(kept());
    // Clerk's first answer only: signing in changes it, and the badge must not jump while the page is leaving
    let known = false;
    return clerk.addListener(({ client }) => {
      if (known || !client) return;
      known = true;
      const last = lastWayOf(client.lastAuthenticationStrategy);
      keep(last);
      setWay(last);
    });
  }, [clerk]);
  return way;
}
