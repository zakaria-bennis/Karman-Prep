"use client";

// Where the student is in every lesson: the account's copy, handed down with the portal, and this browser's,
// which is written first, so nothing waits on the network and nothing is lost when it is gone. With no
// student signed in (the design pages) there is only the browser's.
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { merged, type LessonProgress } from "@/lib/lessons/place";
import { saveLessonAction } from "@/lib/lessons/progress-actions";
import { usePortalData } from "../portalData";

type All = Readonly<Record<string, LessonProgress>>;
const EMPTY: All = {};
const EVENT = "kp-lesson-kept";
const keyOf = (viewer: string) => `kp-lessons:${viewer}`;

// one parse for as long as the stored words are the same, so React sees the same object
let last: { raw: string | null; key: string; all: All } = { raw: null, key: "", all: EMPTY };
function read(key: string): All {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return EMPTY; // storage is closed to us: the account's copy still counts
  }
  if (raw === last.raw && key === last.key) return last.all;
  let all: All = EMPTY;
  try {
    const kept = JSON.parse(raw ?? "{}") as Record<string, Partial<LessonProgress>>;
    all = Object.fromEntries(
      Object.entries(kept ?? {}).flatMap(([id, p]) =>
        Array.isArray(p?.parts)
          ? [[id, { place: p.place ?? null, parts: p.parts, done: p.done === true, at: p.at }]]
          : []
      )
    );
  } catch {
    all = EMPTY;
  }
  last = { raw, key, all };
  return all;
}

const listen = (changed: () => void) => {
  window.addEventListener(EVENT, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(EVENT, changed);
    window.removeEventListener("storage", changed);
  };
};

export function useLessons() {
  const portal = usePortalData();
  const viewer = portal?.viewer ?? null;
  const key = keyOf(viewer ?? "design");
  const account = portal?.lessons ?? EMPTY;
  const here = useSyncExternalStore(
    listen,
    () => read(key),
    () => EMPTY
  );
  const all = useMemo(() => merged(account, here), [account, here]);
  /** Keeps a place, here at once and on the account behind it. */
  const keep = useCallback(
    (lesson: string, next: Omit<LessonProgress, "at">) => {
      const now = read(key);
      const mine = merged(
        { [lesson]: { ...next, at: Date.now() } },
        now[lesson] ? { [lesson]: now[lesson] } : {}
      );
      try {
        window.localStorage.setItem(key, JSON.stringify({ ...now, ...mine }));
      } catch {
        // full or closed: the account keeps it
      }
      window.dispatchEvent(new Event(EVENT));
      if (viewer)
        void saveLessonAction({
          lesson,
          place: next.place,
          parts: mine[lesson].parts,
          done: next.done,
        }).catch(() => undefined); // kept here; the next step sends it all again
    },
    [key, viewer]
  );
  return { all, keep };
}
