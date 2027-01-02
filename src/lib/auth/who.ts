// Who is signed in, as this browser knows it, for the parts that are on every page: the theme, the admin's "view as"
// notice and the public site's account circle. They used to ask Clerk themselves, and that put Clerk's code, and
// Clerk's own two scripts, on every public page for every visitor: about a fifth of the code such a page waits for
// before a button works (speed, 2026-12-29). Now Clerk is loaded only where it is needed (components/auth/
// ClerkWhere.tsx) and tells this store; these parts read the store and carry none of Clerk.
import { useSyncExternalStore } from "react";
// types only: nothing of Clerk travels with this file (lib/perf/first-load.test.ts keeps it so)
import type { useClerk, useUser } from "@clerk/nextjs";

export type WhoUser = NonNullable<ReturnType<typeof useUser>["user"]>;
export type WhoClerk = ReturnType<typeof useClerk>;

export interface Who {
  /** False until Clerk has answered, or until a public page has seen that nobody is signed in. */
  isLoaded: boolean;
  isSignedIn: boolean;
  user: WhoUser | null;
  /** Clerk itself, for Sign out and the account window. Null until it has loaded. */
  clerk: WhoClerk | null;
}

const UNKNOWN: Who = { isLoaded: false, isSignedIn: false, user: null, clerk: null };
/** A public page with no session: known at once, with nothing of Clerk loaded. */
export const NOBODY: Who = { isLoaded: true, isSignedIn: false, user: null, clerk: null };

let now: Who = UNKNOWN;
const listeners = new Set<() => void>();
let waiting: ((clerk: WhoClerk) => void)[] = [];

/** Clerk's answer (or NOBODY). Called from an effect, never while a page draws. */
export function tellWho(next: Who) {
  now = next;
  if (next.isLoaded) window.karmanWhose?.(next.user?.id ?? null);
  if (next.clerk) {
    const clerk = next.clerk;
    const asked = waiting;
    waiting = [];
    asked.forEach((answer) => answer(clerk));
  }
  listeners.forEach((listener) => listener());
}

/** Clerk has left the page (a move from a portal to a public page without a reload): nothing is known again. */
export function forgetWho() {
  tellWho(UNKNOWN);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWho(): Who {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => UNKNOWN
  );
}

/** Clerk, as soon as it is here: for a press on Sign out or Account in the moment before it has loaded. */
export function clerkWhenHere(): Promise<WhoClerk> {
  if (now.clerk) return Promise.resolve(now.clerk);
  return new Promise((answer) => waiting.push(answer));
}
