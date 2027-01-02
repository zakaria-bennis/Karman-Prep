// When a whole school signs in at once. Our sign-in service answers only so many people a minute from one address, and
// a school is one address, so some of a class get "too many requests". On the pages where people sign in or sign up,
// this waits and asks again by itself instead: 10 to 20 seconds, never everyone at the same second, or as long as the
// service says. The button that was pressed stays busy meanwhile, and InLine.tsx says what is going on. After four
// tries the answer is let through, and the form says it in its own words.
import { useEffect, useSyncExternalStore } from "react";

const TRIES = 4;
const LEAST_MS = 10_000;
const MOST_MS = 60_000;
/** Signing in and signing up, in Clerk's own addresses. */
const ASKS = /\/v1\/client\/sign_(ins|ups)(\/|\?|$)/;

let waiting = 0;
const watching = new Set<() => void>();
const count = (by: number) => {
  waiting += by;
  for (const tell of watching) tell();
};
const watch = (tell: () => void) => {
  watching.add(tell);
  return () => void watching.delete(tell);
};

/** A request of this visitor's is waiting its turn right now. */
export const inLineNow = () => waiting > 0;

/** How long to wait: what the service asks for when it says so, and always up to ten seconds of chance on top. */
export function waitFor(retryAfter: string | null, chance = Math.random()): number {
  const asked = Number(retryAfter) * 1000;
  const least = asked > 0 ? Math.min(asked, MOST_MS) : LEAST_MS;
  return Math.round(least + chance * 10_000);
}

/** The browser's `fetch`, patient with the sign-in service and the same for everything else. */
export function patient(plain: typeof fetch): typeof fetch {
  return async (input, init) => {
    const address = input instanceof Request ? input.url : String(input);
    if (!ASKS.test(address)) return plain(input, init);
    // a request can be sent once only: each try sends a copy
    const ask = () => plain(input instanceof Request ? input.clone() : input, init);
    let answer = await ask();
    if (answer.status !== 429) return answer;
    count(1);
    try {
      for (let tried = 1; tried < TRIES && answer.status === 429; tried++) {
        await new Promise((r) => setTimeout(r, waitFor(answer.headers.get("retry-after"))));
        answer = await ask();
      }
    } finally {
      count(-1);
    }
    return answer;
  };
}

/** For a page where people sign in or sign up. True while this visitor is waiting in line. */
export function useInLine(): boolean {
  useEffect(() => {
    const plain = window.fetch;
    const mine = patient(plain.bind(window));
    window.fetch = mine;
    return () => {
      if (window.fetch === mine) window.fetch = plain;
    };
  }, []);
  return useSyncExternalStore(watch, inLineNow, () => false);
}
