// Where a question's calculator work is kept (founder, 2026-12-01). Browser only, nothing is sent
// to the server:
//   kept   every question's calculator for this tab, by its key (attempt + question), in
//          sessionStorage: leaving a question and coming back, or reloading, finds the work again.
//   saved  a bookmarked question's calculator, by question id alone, in localStorage: it is there
//          when that question is opened again later, in any quiz or from the Mistake Log
//          (which asks and trims through src/lib/quiz/saved-calculator.ts).
// Each shelf holds a list of [key, state] pairs, oldest first; over its limit, or when the browser
// has no room, the oldest are not stored. Every storage access is guarded, so with storage off a shelf still
// works for the page. In host/, so it is not part of the always-loaded calculator code (AR-33);
// no browser global at module scope.

import { SAVED_CALCULATORS_KEY } from "@/lib/quiz/saved-calculator";

export const KEPT_KEY = "karman.calculator.kept";
export const SAVED_KEY = SAVED_CALCULATORS_KEY;
/** The most calculators the tab keeps; the oldest goes first. */
export const KEPT_LIMIT = 120;
/** The most bookmarked calculators the browser keeps. */
export const SAVED_LIMIT = 60;

type Pair = [string, unknown];

function isPairs(value: unknown): value is Pair[] {
  return (
    Array.isArray(value) &&
    value.every((p) => Array.isArray(p) && p.length === 2 && typeof p[0] === "string")
  );
}

export class Shelf {
  private pairs: Map<string, unknown> | null = null;

  constructor(
    private readonly storage: () => Storage,
    private readonly name: string,
    private readonly limit: number
  ) {}

  private load(): Map<string, unknown> {
    if (this.pairs !== null) return this.pairs;
    let stored: Pair[] = [];
    try {
      const parsed: unknown = JSON.parse(this.storage().getItem(this.name) ?? "[]");
      if (isPairs(parsed)) stored = parsed;
    } catch {
      // no storage, or a value that is not ours: start empty
    }
    this.pairs = new Map(stored);
    return this.pairs;
  }

  private write(): void {
    // A full browser: store the newer half instead. With storage off nothing is stored, and the
    // page still has every pair in memory.
    const pairs = [...this.load()];
    for (const from of [0, Math.ceil(pairs.length / 2)]) {
      try {
        this.storage().setItem(this.name, JSON.stringify(pairs.slice(from)));
        return;
      } catch {
        // try the smaller list, then give up
      }
    }
  }

  get(key: string): unknown {
    return this.load().get(key);
  }

  has(key: string): boolean {
    return this.load().has(key);
  }

  set(key: string, state: unknown): void {
    const pairs = this.load();
    pairs.delete(key); // back to the newest end
    pairs.set(key, state);
    while (pairs.size > this.limit) pairs.delete(pairs.keys().next().value as string);
    this.write();
  }

  delete(key: string): void {
    if (this.load().delete(key)) this.write();
  }

  /** Forgets what was read, so the next call reads storage again (a page outside trimmed it). */
  refresh(): void {
    this.pairs = null;
  }
}

export const keptShelf = new Shelf(() => sessionStorage, KEPT_KEY, KEPT_LIMIT);
export const savedShelf = new Shelf(() => localStorage, SAVED_KEY, SAVED_LIMIT);

/**
 * The question id of a scope's key, for the bookmark shelf: the text after the last ":". Attempt
 * ids may hold ":" themselves (an exam's `sitting:module`); question ids never do.
 */
export function savedIdOf(questionKey: string): string {
  return questionKey.slice(questionKey.lastIndexOf(":") + 1);
}
