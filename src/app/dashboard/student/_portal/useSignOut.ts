"use client";

// Sign out, wherever the portal offers it (Settings, and the desktop's account menu). A real
// session is ended by Clerk, then the home page loads afresh (lib/auth/sign-out.ts); the local
// sign-in bypass and the design page have no Clerk session, so they just go home.
// Pressed before Clerk has loaded, it waits for it: going home at once left the person signed in.
import { useClerk, useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { AFTER_SIGN_OUT, signOutFully } from "@/lib/auth/sign-out";

/** Clerk has not loaded after this long: the button comes back, to be pressed again. */
const GIVE_UP_MS = 10_000;

export function useSignOut(): { signOut: () => void; leaving: boolean } {
  const clerk = useClerk();
  const { user, isLoaded } = useUser();
  const [leaving, setLeaving] = useState(false);
  const gone = useRef(false);
  const waiting = isLoaded === false;
  const someone = !!user;
  useEffect(() => {
    if (!leaving || gone.current) return;
    if (waiting) {
      const t = setTimeout(() => setLeaving(false), GIVE_UP_MS);
      return () => clearTimeout(t);
    }
    gone.current = true;
    if (someone) void signOutFully(clerk);
    else window.location.assign(AFTER_SIGN_OUT);
  }, [leaving, waiting, someone, clerk]);
  return { signOut: () => setLeaving(true), leaving };
}
