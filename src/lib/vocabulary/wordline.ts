// What Wordline needs from the vocabulary list. Founder's spec (2026-11-23), settled on 2026-12-10: one daily
// puzzle, the same word for everyone that day, then a new one tomorrow ("It's one daily puzzle"). Wordle rules
// on words from the bank's vocabulary questions; on the third guess the player unlocks one hint of their
// choice, root, prefix or suffix. The hint fills in (or tells) those letters and says what the part means. A
// word without that part says so ("out of luck"), and the hint is used up ("if there's no prefix, their hint
// is used up"). The screen is src/app/dashboard/student/_portal/Wordline.tsx.
import { MAX_GUESSES } from "./daily-word";
import { WORDS, usesOf, type PartKind, type VocabWord } from "./word-list";

/** The guess on which the hint unlocks: once two guesses are in, the player may take it before the
 *  third. */
export const HINT_UNLOCKS_ON_GUESS = 3;

/** True when the hint may be taken, after this many guesses. */
export function hintOpen(guessesMade: number): boolean {
  return guessesMade >= HINT_UNLOCKS_ON_GUESS - 1;
}

export const WORDLINE_MIN = 5;
export const WORDLINE_MAX = 9;

/** The words Wordline can ask: list words of letters only, 5 to 9 long. Longer ones are too hard in six
 *  guesses (a call made on 2026-11-29); the accepted-guess lists in public/vocabulary/ cover 5 to 15. */
export function wordlineAnswers(): VocabWord[] {
  return WORDS.filter(
    (w) => /^[a-z]+$/.test(w.word) && w.word.length >= WORDLINE_MIN && w.word.length <= WORDLINE_MAX
  );
}

/** The calendar day on the player's own clock, as YYYY-MM-DD: the puzzle changes at their midnight. */
export function localDay(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (const c of value) {
    hash ^= c.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** The first day of the daily puzzle; every word comes once before the order repeats. */
const FIRST_DAY = Date.UTC(2026, 11, 10);
let order: VocabWord[] | null = null;

/** The day's word: the same for every player on that date. */
export function dailyAnswer(day: string): VocabWord {
  const at = Date.parse(`${day}T00:00:00.000Z`);
  if (!Number.isFinite(at)) throw new Error("Invalid puzzle day");
  order ??= wordlineAnswers().sort(
    (a, b) =>
      stableHash(`wordline:${a.word}`) - stableHash(`wordline:${b.word}`) ||
      a.word.localeCompare(b.word)
  );
  const n = Math.floor((at - FIRST_DAY) / 86_400_000);
  return order[((n % order.length) + order.length) % order.length];
}

/** One day's game, kept on the device so the puzzle is played once. */
export interface WordlineDay {
  day: string;
  guesses: string[];
  /** The kind of hint taken, or null. */
  hint: PartKind | null;
}

const KEY = "karman:wordline:v1";

/** The saved game for this day, or a fresh one when there is none, it is another day's, or it is broken. */
export function restoreDay(raw: string | null, day: string): WordlineDay {
  const fresh: WordlineDay = { day, guesses: [], hint: null };
  try {
    const v = raw ? (JSON.parse(raw) as Partial<WordlineDay>) : null;
    if (!v || v.day !== day || !Array.isArray(v.guesses)) return fresh;
    const length = dailyAnswer(day).word.length;
    const shape = new RegExp(`^[a-z]{${length}}$`);
    if (v.guesses.length > MAX_GUESSES || !v.guesses.every((g) => shape.test(String(g))))
      return fresh;
    const hint = v.hint === "prefix" || v.hint === "root" || v.hint === "suffix" ? v.hint : null;
    return { day, guesses: v.guesses.map(String), hint };
  } catch {
    return fresh;
  }
}

export function loadDay(day: string): WordlineDay {
  try {
    return restoreDay(localStorage.getItem(KEY), day);
  } catch {
    return restoreDay(null, day);
  }
}

export function saveDay(game: WordlineDay): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(game));
  } catch {
    // storage blocked or full: the game lasts for this visit only
  }
}

export type WordlineHint =
  | {
      kind: PartKind;
      found: true;
      /** The part as written ("in-"). */
      part: string;
      meaning: string;
      origin: string | null;
      /** The letters in this word, or null when the modern spelling hides the part. */
      letters: string | null;
      /** Where those letters sit in the word (0-based), to fill in; empty when hidden. */
      positions: number[];
      /** What the hint says. */
      text: string;
    }
  | { kind: PartKind; found: false; text: string };

const OUT_OF_LUCK: Record<PartKind, string> = {
  prefix: "No prefix. Out of luck.",
  root: "No clear root. Out of luck.",
  suffix: "No suffix. Out of luck.",
};

function where(word: string, letters: string, kind: PartKind, after: number): number {
  if (kind === "prefix") return word.startsWith(letters) ? 0 : word.indexOf(letters);
  if (kind === "suffix") return word.lastIndexOf(letters);
  const at = word.indexOf(letters, after);
  return at >= 0 ? at : word.indexOf(letters);
}

/** The hint of one kind for a word. With more than one part of a kind, the outermost: the first prefix, the
 *  first root, the last suffix. */
export function wordlineHint(word: VocabWord, kind: PartKind): WordlineHint {
  const uses = usesOf(word, kind);
  if (uses.length === 0) return { kind, found: false, text: OUT_OF_LUCK[kind] };
  const use = kind === "suffix" ? uses[uses.length - 1] : uses[0];
  const prefixLen = word.prefixes[0]?.letters?.length ?? 0;
  const at = use.letters ? where(word.word, use.letters, kind, prefixLen) : -1;
  const positions = use.letters && at >= 0 ? [...use.letters].map((_, i) => at + i) : [];
  const about = use.part.origin ? `${use.part.meaning} (${use.part.origin})` : use.part.meaning;
  return {
    kind,
    found: true,
    part: use.part.part,
    meaning: use.part.meaning,
    origin: use.part.origin,
    letters: positions.length ? use.letters : null,
    positions,
    text: `${use.part.part} means ${about}.`,
  };
}
