"use client";

// Sign out, wherever the portal offers it (Settings, and the desktop's account menu). A real
// session is ended by Clerk, then the home page loads afresh (lib/auth/sign-out.ts); the local
// sign-in bypass and the design page have no Clerk session, so they just go home.
// Pressed before Clerk has loaded, it waits for it: going home at once left the person signed in.
// `signOutTo` goes on to another page instead (the tutor's welcome, app/tutors/welcome). A page that needs the
// person signed out would only send them back, so when it fails it stays here and `stuck` says so.
import { useClerk, useUser } from "@clerk/nextjs";
import { useEffect, useRef, useState } from "react";
import { AFTER_SIGN_OUT, signOutFully, stayHere } from "@/lib/auth/sign-out";

/** Clerk has not loaded, or not answered, after this long: the button comes back, to be pressed again. */
const GIVE_UP_MS = 10_000;

export function useSignOut(): {
  signOut: () => void;
  signOutTo: (to: string) => void;
  leaving: boolean;
  stuck: boolean;
} {
  const clerk = useClerk();
  const { user, isLoaded } = useUser();
  const [leaving, setLeaving] = useState(false);
  const [stuck, setStuck] = useState(false);
  const next = useRef<string | null>(null);
  const gone = useRef(false);
  const waiting = isLoaded === false;
  const someone = !!user;
  useEffect(() => {
    if (!leaving || gone.current) return;
    const giveUp = () => {
      gone.current = false;
      stayHere();
      setLeaving(false);
      setStuck(true);
    };
    if (waiting) {
      const t = setTimeout(giveUp, GIVE_UP_MS);
      return () => clearTimeout(t);
    }
    gone.current = true;
    const to = next.current;
    if (!someone) window.location.assign(to ?? AFTER_SIGN_OUT);
    else if (to === null) void signOutFully(clerk);
    else {
      const t = setTimeout(giveUp, GIVE_UP_MS);
      void signOutFully(clerk, to, giveUp).then(() => clearTimeout(t));
    }
  }, [leaving, waiting, someone, clerk]);
  const start = (to: string | null) => {
    if (leaving) return;
    next.current = to;
    setStuck(false);
    setLeaving(true);
  };
  return { signOut: () => start(null), signOutTo: start, leaving, stuck };
}
