// The flashcard decks (founder's spec, 2026-11-23): prefixes, roots and suffixes (front the part, back its
// meaning and example words), whole words (front the word, back its meaning and breakdown), filterable by a
// prefix or a root, and the grammar rules (src/lib/vocabulary/grammar-deck.ts). Pure data: the portal's screen is
// src/app/dashboard/student/_portal/Flashcards.tsx (the older one on /learn/daily is
// src/components/vocabulary/Flashcards.tsx).
import {
  PARTS,
  WORDS,
  findPart,
  usesOf,
  wordsUsing,
  type PartKind,
  type VocabWord,
  type WordPart,
} from "./word-list";

export type DeckId = PartKind | "word" | "grammar";

export const DECKS: readonly { id: DeckId; label: string }[] = [
  { id: "prefix", label: "Prefixes" },
  { id: "root", label: "Roots" },
  { id: "suffix", label: "Suffixes" },
  { id: "word", label: "Words" },
  { id: "grammar", label: "Grammar" },
];

/** One line of a word's breakdown on the back of its card. */
export interface BreakdownLine {
  kind: PartKind;
  /** The part as written ("in-"), or null when the word has none. */
  part: string | null;
  meaning: string | null;
  origin: string | null;
  /** The letters in this word, or null when the spelling hides them. */
  letters: string | null;
  /** What the card says: "in- (not, Latin)", "No prefix", "No clear root". */
  text: string;
}

export interface PartCard {
  id: string;
  deck: PartKind;
  front: string;
  meaning: string;
  origin: string | null;
  examples: readonly string[];
  /** How many list words use it. */
  count: number;
  from: WordPart["from"];
  sourceUrl: string | null;
}

export interface WordCard {
  id: string;
  deck: "word";
  front: string;
  meaning: string;
  pos: VocabWord["pos"];
  breakdown: readonly BreakdownLine[];
}

export interface GrammarCard {
  id: string;
  deck: "grammar";
  /** A rule's name, or a sentence to fix. */
  front: string;
  /** The rule in one plain sentence. */
  rule: string;
  /** A sentence that follows the rule (for a sentence to fix, the fixed sentence). */
  example: string;
  skillId: string;
  kind: "rule" | "fix";
}

export type Flashcard = PartCard | WordCard | GrammarCard;

const NONE: Record<PartKind, string> = {
  prefix: "No prefix",
  root: "No clear root",
  suffix: "No suffix",
};
const LABEL: Record<PartKind, string> = { prefix: "Prefix", root: "Root", suffix: "Suffix" };

export function partCard(part: WordPart): PartCard {
  return {
    id: `${part.kind}:${part.id}`,
    deck: part.kind,
    front: part.part,
    meaning: part.meaning,
    origin: part.origin,
    examples: part.examples,
    count: part.count,
    from: part.from,
    sourceUrl: part.sourceUrl,
  };
}

/** A word's breakdown, one line per part, with an honest line for each kind it lacks. */
export function breakdownOf(word: VocabWord): BreakdownLine[] {
  const lines: BreakdownLine[] = [];
  for (const kind of ["prefix", "root", "suffix"] as const) {
    const uses = usesOf(word, kind);
    if (uses.length === 0) {
      lines.push({
        kind,
        part: null,
        meaning: null,
        origin: null,
        letters: null,
        text: NONE[kind],
      });
      continue;
    }
    for (const { part, letters } of uses) {
      const about = part.origin ? `${part.meaning}, ${part.origin}` : part.meaning;
      lines.push({
        kind,
        part: part.part,
        meaning: part.meaning,
        origin: part.origin,
        letters,
        text: `${LABEL[kind]}: ${part.part} (${about})`,
      });
    }
  }
  return lines;
}

export function wordCard(word: VocabWord): WordCard {
  return {
    id: `word:${word.word}`,
    deck: "word",
    front: word.word,
    meaning: word.meaning,
    pos: word.pos,
    breakdown: breakdownOf(word),
  };
}

/** A filter for the decks: one prefix or one root. */
export interface PartFilter {
  kind: "prefix" | "root";
  id: string;
}

/** The prefixes and roots worth filtering by: those at least `min` list words use, most used first. */
export function filterOptions(kind: PartFilter["kind"], min = 2): WordPart[] {
  return PARTS[kind]
    .filter((p) => p.count >= min)
    .sort((a, b) => b.count - a.count || a.part.localeCompare(b.part));
}

/** The cards of a part or word deck. With a filter, the word deck holds only the words that use that
 *  part, and the part decks hold only the parts those words use. */
export function deckCards(deck: Exclude<DeckId, "grammar">, filter?: PartFilter): Flashcard[] {
  const filterPart = filter ? findPart(filter.kind, filter.id) : undefined;
  if (filter && !filterPart) return [];
  const words = filterPart ? wordsUsing(filterPart) : WORDS;
  if (deck === "word") return words.map(wordCard);
  if (!filterPart) return PARTS[deck].map(partCard);
  const used = new Set(words.flatMap((w) => usesOf(w, deck).map((u) => u.part)));
  return PARTS[deck].filter((p) => used.has(p)).map(partCard);
}
