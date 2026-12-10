// The flashcard decks (founder's spec, 2026-11-23; made simple on 2026-12-10: "It should be very simple"):
// three decks and nothing to filter.
//   Word parts   every prefix, root and suffix: front the part, back its meaning and example words
//   Vocabulary   every list word: front the word, back its meaning and breakdown
//   Grammar      the grammar rules (src/data/vocabulary/grammar-rules.ts): front the rule's name, back the
//                rule and a sentence that follows it
// Pure data: the portal's screen is src/app/dashboard/student/_portal/Flashcards.tsx (the older one on
// /learn/daily is src/components/vocabulary/Flashcards.tsx).
import { GRAMMAR_RULES } from "@/data/vocabulary/grammar-rules";
import { PARTS, WORDS, usesOf, type PartKind, type VocabWord, type WordPart } from "./word-list";

export type DeckId = "parts" | "words" | "grammar";

export const DECKS: readonly { id: DeckId; label: string }[] = [
  { id: "parts", label: "Word parts" },
  { id: "words", label: "Vocabulary" },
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
  /** The rule's name. */
  front: string;
  /** The rule in plain words. */
  rule: string;
  /** A sentence that follows the rule. */
  example: string;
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

export function ruleCards(): GrammarCard[] {
  return GRAMMAR_RULES.map((r) => ({
    id: `grammar:${r.id}`,
    deck: "grammar",
    front: r.name,
    rule: r.rule,
    example: r.example,
  }));
}

/** The cards of one deck, in order: prefixes, then roots, then suffixes; words A to Z; rules by topic. */
export function deckCards(deck: DeckId): Flashcard[] {
  if (deck === "grammar") return ruleCards();
  if (deck === "words") return WORDS.map(wordCard);
  return [...PARTS.prefix, ...PARTS.root, ...PARTS.suffix].map(partCard);
}
