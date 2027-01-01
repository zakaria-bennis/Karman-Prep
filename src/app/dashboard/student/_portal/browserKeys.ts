"use client";

// Whose browser memory it is. Two students can share one computer (a family's, a school's): what a page keeps in
// this browser is kept under the signed-in student, so one never sees where the other is in the flashcards, plays
// the Word Line the other has finished, or misses the first tour because the other saw it. The design page, with
// nobody signed in, uses the plain name.
let viewer: string | null = null;

/** Says who is signed in: the portal does, before anything is read. Nothing on the server, which serves everyone. */
export function browserOf(who: string | null) {
  if (typeof window !== "undefined") viewer = who;
}

/** This student's own name for `key`. What was kept before names were per student goes to the first who comes. */
export function ownKey(key: string): string {
  if (!viewer) return key;
  const own = `${key}:${viewer}`;
  try {
    const before = localStorage.getItem(key);
    if (before !== null) {
      if (localStorage.getItem(own) === null) localStorage.setItem(own, before);
      localStorage.removeItem(key);
    }
  } catch {
    // storage blocked or full: nothing to carry over
  }
  return own;
}
