// One short sentence the portal says over the page when something did not go through (Said.tsx), in place
// of the browser's own gray box. Any code may call it, a component or not.
import { useSyncExternalStore } from "react";

type Sentence = { text: string; /** So the same sentence said twice shows twice. */ nth: number };
let now: Sentence | null = null;
let nth = 0;
const heard = new Set<() => void>();
const set = (next: Sentence | null) => {
  now = next;
  heard.forEach((f) => f());
};

export const say = (text: string) => set({ text, nth: ++nth });
export const unsay = () => set(null);

const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};
export const useSaid = () =>
  useSyncExternalStore(
    listen,
    () => now,
    () => null
  );

/** How long it stays: time to read it, and a little more. */
export const staysFor = (text: string) => Math.max(5000, 2500 + text.length * 70);
