// What Wordline needs from the vocabulary list (founder's spec, 2026-11-23): Wordle rules on words from the
// bank's vocabulary questions; on the third guess the player unlocks one hint of their choice, root, prefix
// or suffix. The hint fills in (or tells) those letters and says what the part means. A word without that part
// says so ("out of luck"), and the hint is used up. The screen is
// src/app/dashboard/student/_portal/Wordline.tsx.
import { WORDS, usesOf, type PartKind, type VocabWord } from "./word-list";

/** The guess on which the hint unlocks: once two guesses are in, the player may take it before the
 *  third. */
export const HINT_UNLOCKS_ON_GUESS = 3;

/** True when the hint may be taken, after this many guesses. */
export function hintOpen(guessesMade: number): boolean {
  return guessesMade >= HINT_UNLOCKS_ON_GUESS - 1;
}

/** A word to ask, other than the ones already asked when there are others left. */
export function pickAnswer(
  asked: ReadonlySet<string>,
  random: () => number = Math.random
): VocabWord {
  const all = wordlineAnswers();
  const fresh = all.filter((w) => !asked.has(w.word));
  const pool = fresh.length ? fresh : all;
  return pool[Math.floor(random() * pool.length)];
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
