import { AsyncLocalStorage } from "node:async_hooks";

const asking = new AsyncLocalStorage<true>();

/** While a page is drawn, a read asked a second time is answered from the first one, without going out (React does so
 *  for every GET): what was read before a write is read again just as it was, and a read that failed fails again at
 *  once. Inside this, every read of the admin client really goes out. */
export const fresh = <T>(work: () => T): T => asking.run(true, work);

/** A request with a signal of its own is never answered from another one. */
export const asked = (init?: RequestInit): RequestInit | undefined =>
  asking.getStore() && !init?.signal ? { ...init, signal: new AbortController().signal } : init;
