// The flashcard decks (founder, 2026-12-22): four sets, each cut into packs of twenty, so a pack is a day's
// piece of work. No suffixes, and grammar is taught in lessons, not on cards.
//   Prefixes, Roots  front the part, back its meaning and example words
//   Vocabulary       the 400 hard words (src/data/vocabulary/hard-words.ts): front the word, back its meaning, prefix and root
//   Transitions      front the transition, back its type, its meaning and an example, most frequent first
// Pure data: the portal's screen is src/app/dashboard/student/_portal/Flashcards.tsx (the older one on
// /learn/daily is src/components/vocabulary/Flashcards.tsx).
import { HARD_WORDS } from "@/data/vocabulary/hard-words";
import { PARTS, findWord, usesOf, type PartKind, type VocabWord, type WordPart } from "./word-list";
import { TRANSITION_TYPES, transitions, type Transition } from "./transitions";

export type DeckId = "prefixes" | "roots" | "words" | "transitions";

export const DECKS: readonly { id: DeckId; label: string }[] = [
  { id: "prefixes", label: "Prefixes" },
  { id: "roots", label: "Roots" },
  { id: "words", label: "Vocabulary" },
  { id: "transitions", label: "Transitions" },
];

/** Cards in a pack. */
export const PACK = 20;

/** The packs of a deck of `total` cards, as [first, end) places. A last pack of under five joins the one
 *  before it. */
export function packsOf(total: number): { start: number; end: number }[] {
  const count = Math.max(1, Math.floor(total / PACK) + (total % PACK >= 5 ? 1 : 0));
  return Array.from({ length: count }, (_, i) => ({
    start: i * PACK,
    end: i === count - 1 ? total : (i + 1) * PACK,
  }));
}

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

export interface TransitionCard {
  id: string;
  deck: "transition";
  front: string;
  /** "Continuing", "Contrast" or "Cause and effect". */
  group: string;
  /** The type inside the group, or null for contrast, which has none. */
  type: string | null;
  meaning: string;
  example: string;
}

export type Flashcard = PartCard | WordCard | TransitionCard;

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
    breakdown: breakdownOf(word).filter((line) => line.kind !== "suffix"),
  };
}

export function transitionCard(t: Transition): TransitionCard {
  const { group, label } = TRANSITION_TYPES[t.type];
  return {
    id: `transition:${t.text}`,
    deck: "transition",
    front: t.text,
    group,
    type: label,
    meaning: t.meaning,
    example: t.example,
  };
}

/** The cards of one deck, in order: parts A to Z, words mixed, transitions most frequent first. */
export function deckCards(deck: DeckId): Flashcard[] {
  if (deck === "transitions") return transitions.map(transitionCard);
  if (deck === "words")
    return HARD_WORDS.map((w) => {
      const word = findWord(w);
      if (!word) throw new Error(`Not in the word list: ${w}`);
      return wordCard(word);
    });
  return PARTS[deck === "prefixes" ? "prefix" : "root"].map(partCard);
}
