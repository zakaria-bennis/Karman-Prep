// The vocabulary list behind the flashcards and Wordline's hints (founder's spec, 2026-11-23): every word in
// the answer choices of the live bank's real "Words in context" questions, with a plain meaning and its
// breakdown into prefix, root and suffix, and the three lists of parts a student studies.
//
// The data files (src/data/vocabulary/words/, src/data/vocabulary/parts/) keep one entry per line as a
// short "|"-separated string so 1,500 words fit in a few files; this module reads them into typed objects
// once. How the list was made and checked: docs/vocabulary-content.md.
import { PREFIXES } from "@/data/vocabulary/parts/prefixes";
import { ROOTS_A_L } from "@/data/vocabulary/parts/roots-a-l";
import { ROOTS_M_Z } from "@/data/vocabulary/parts/roots-m-z";
import { SUFFIXES } from "@/data/vocabulary/parts/suffixes";
import { WORDS_A_E } from "@/data/vocabulary/words/words-a-e";
import { WORDS_F_O } from "@/data/vocabulary/words/words-f-o";
import { WORDS_P_Z } from "@/data/vocabulary/words/words-p-z";

export type PartKind = "prefix" | "root" | "suffix";

/** One prefix, root or suffix a student studies. */
export interface WordPart {
  kind: PartKind;
  /** Unique within its kind: the part itself, or the part and its sense when one spelling has two
   *  meanings ("in-(not)", "in-(in)"). */
  id: string;
  /** As it is written on the card: "un-", "cred", "-ous". */
  part: string;
  meaning: string;
  /** The language the part comes from, or null when the source does not record it. */
  origin: string | null;
  /** "bank": used by a word in the list. "added": a common SAT-level part no list word uses, added so the
   *  list is complete for learning. */
  from: "bank" | "added";
  /** Two or three words that use it (list words for bank parts). */
  examples: readonly string[];
  /** How many list words use it (0 for added parts). */
  count: number;
  /** A dictionary page for the part's meaning, where one was checked. */
  sourceUrl: string | null;
}

/** A part as it sits in one word. */
export interface PartUse {
  part: WordPart;
  /** The letters as they appear in this word, or null when the part is hidden by the modern spelling. */
  letters: string | null;
}

export type PartOfSpeech = "noun" | "verb" | "adjective" | "adverb" | "other";

export interface VocabWord {
  word: string;
  pos: PartOfSpeech;
  meaning: string;
  prefixes: readonly PartUse[];
  roots: readonly PartUse[];
  suffixes: readonly PartUse[];
}

const POS: readonly PartOfSpeech[] = ["noun", "verb", "adjective", "adverb", "other"];

function parsePart(kind: PartKind, line: string): Omit<WordPart, "count"> {
  const [id, part, meaning, origin, from, examples, sourceUrl] = line.split("|");
  if (!id || !part || !meaning || (from !== "bank" && from !== "added"))
    throw new Error(`Bad ${kind} line: ${line}`);
  return {
    kind,
    id,
    part,
    meaning,
    origin: origin || null,
    from,
    examples: examples ? examples.split(",") : [],
    sourceUrl: sourceUrl || null,
  };
}

const rawParts = [
  ...PREFIXES.map((line) => parsePart("prefix", line)),
  ...[...ROOTS_A_L, ...ROOTS_M_Z].map((line) => parsePart("root", line)),
  ...SUFFIXES.map((line) => parsePart("suffix", line)),
];

const key = (kind: PartKind, id: string) => `${kind}:${id}`;
const counts = new Map<string, number>();
const partIndex = new Map<string, WordPart>();
// counts are filled in below, once the words are read; the objects are shared, so every word sees them
for (const raw of rawParts) {
  const k = key(raw.kind, raw.id);
  if (partIndex.has(k)) throw new Error(`Duplicate part ${k}`);
  partIndex.set(k, { ...raw, count: 0 });
}

function parseUses(kind: PartKind, field: string, word: string): PartUse[] {
  if (!field) return [];
  return field.split(",").map((ref) => {
    const [id, letters] = ref.split("@");
    const part = partIndex.get(key(kind, id));
    if (!part) throw new Error(`${word}: unknown ${kind} ${id}`);
    counts.set(key(kind, id), (counts.get(key(kind, id)) ?? 0) + 1);
    return { part, letters: letters || null };
  });
}

function parseWord(line: string): VocabWord {
  const [word, pos, meaning, prefixes, roots, suffixes] = line.split("|");
  if (!word || !meaning || !POS.includes(pos as PartOfSpeech))
    throw new Error(`Bad word line: ${line}`);
  return {
    word,
    pos: pos as PartOfSpeech,
    meaning,
    prefixes: parseUses("prefix", prefixes, word),
    roots: parseUses("root", roots, word),
    suffixes: parseUses("suffix", suffixes, word),
  };
}

/** Every word in the list, A to Z. */
export const WORDS: readonly VocabWord[] = [...WORDS_A_E, ...WORDS_F_O, ...WORDS_P_Z].map(
  parseWord
);

for (const [k, n] of counts) (partIndex.get(k) as WordPart).count = n;

/** Every part, by kind, A to Z by how it is written. */
export const PARTS: Record<PartKind, readonly WordPart[]> = {
  prefix: [...partIndex.values()].filter((p) => p.kind === "prefix"),
  root: [...partIndex.values()].filter((p) => p.kind === "root"),
  suffix: [...partIndex.values()].filter((p) => p.kind === "suffix"),
};
for (const kind of Object.keys(PARTS) as PartKind[])
  (PARTS[kind] as WordPart[]).sort(
    (a, b) => a.part.localeCompare(b.part) || a.id.localeCompare(b.id)
  );

export function findPart(kind: PartKind, id: string): WordPart | undefined {
  return partIndex.get(key(kind, id));
}

const wordIndex = new Map(WORDS.map((w) => [w.word, w]));

export function findWord(word: string): VocabWord | undefined {
  return wordIndex.get(word.toLowerCase());
}

/** The parts of one kind in a word. */
export function usesOf(word: VocabWord, kind: PartKind): readonly PartUse[] {
  return kind === "prefix" ? word.prefixes : kind === "root" ? word.roots : word.suffixes;
}

/** The list words that use a part. */
export function wordsUsing(part: WordPart): VocabWord[] {
  return WORDS.filter((w) => usesOf(w, part.kind).some((use) => use.part === part));
}
