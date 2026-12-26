// The ten grammar lessons (founder, 2026-12-22): 45 small rules, each one short idea and a sentence or two
// to fix. They open from the Library (Standard English Conventions), and each rule is also part of the
// lesson of the skill it belongs to, so a student sent there by the study plan learns exactly that skill's
// rules. A rule has one id wherever it is taught: done once, it is done in both.
//
// The list follows the grammar the SAT tests. Every word and every sentence is Karman's own.
import type { Part } from "../steps";

export interface GrammarLesson {
  id: string;
  name: string;
  /** Its rules, in order: the ids of its parts. */
  rules: readonly string[];
  /** The skill whose strategy quiz ends it. */
  quizSkill: string;
}

export const GRAMMAR: readonly GrammarLesson[] = [
  {
    id: "grammar-1",
    name: "Periods, semicolons and question marks",
    rules: ["g1-two", "g1-same", "g1-however", "g1-ask"],
    quizSkill: "rw-sentence-boundaries",
  },
  {
    id: "grammar-2",
    name: "Commas with and, but, so",
    rules: ["g2-join", "g2-alone", "g2-half"],
    quizSkill: "rw-sentence-boundaries",
  },
  {
    id: "grammar-3",
    name: "Commas after an opening clause",
    rules: ["g3-cannot", "g3-comma"],
    quizSkill: "rw-essential-and-extra-details",
  },
  {
    id: "grammar-4",
    name: "Colons and dashes",
    rules: ["g4-full", "g4-list", "g4-explain"],
    quizSkill: "rw-colons-and-dashes",
  },
  {
    id: "grammar-5",
    name: "Extra information",
    rules: ["g5-out", "g5-commas", "g5-dashes", "g5-parens", "g5-mix", "g5-word"],
    quizSkill: "rw-essential-and-extra-details",
  },
  {
    id: "grammar-6",
    name: "Names, titles and commas you don't need",
    rules: [
      "g6-needed",
      "g6-extra",
      "g6-list",
      "g6-swap",
      "g6-of",
      "g6-verb",
      "g6-pair",
      "g6-that",
    ],
    quizSkill: "rw-unneeded-punctuation",
  },
  {
    id: "grammar-7",
    name: "Transitions",
    rules: ["g7-link", "g7-add", "g7-cause", "g7-turn"],
    quizSkill: "rw-transitions-contrast",
  },
  {
    id: "grammar-8",
    name: "Apostrophes and pronouns",
    rules: ["g8-owner", "g8-its", "g8-match", "g8-noun", "g8-who"],
    quizSkill: "rw-plurals-and-possessives",
  },
  {
    id: "grammar-9",
    name: "Verbs: agreement and tense",
    rules: ["g9-and", "g9-skip", "g9-each", "g9-stay", "g9-has", "g9-had"],
    quizSkill: "rw-subject-verb-agreement",
  },
  {
    id: "grammar-10",
    name: "Matching parts",
    rules: ["g10-list", "g10-pair", "g10-beside", "g10-compare"],
    quizSkill: "rw-modifier-placement",
  },
];

/** The rules a grammar skill's own lesson teaches, in order. */
export const RULES_OF: Readonly<Record<string, readonly string[]>> = {
  "rw-sentence-boundaries": [
    "g1-two",
    "g2-alone",
    "g2-join",
    "g2-half",
    "g1-same",
    "g1-however",
    "g1-ask",
  ],
  "rw-transition-placement": ["g7-link"],
  "rw-colons-and-dashes": ["g4-full", "g4-list", "g4-explain", "g6-list", "g10-list", "g10-pair"],
  "rw-essential-and-extra-details": [
    "g3-cannot",
    "g3-comma",
    "g5-out",
    "g5-commas",
    "g5-dashes",
    "g5-parens",
    "g5-mix",
    "g5-word",
    "g6-needed",
    "g6-extra",
  ],
  "rw-unneeded-punctuation": ["g6-swap", "g6-of", "g6-verb", "g6-pair", "g6-that"],
  "rw-transitions-adding-on": ["g7-link", "g7-add"],
  "rw-transitions-contrast": ["g7-link", "g7-turn"],
  "rw-transitions-cause-and-sequence": ["g7-link", "g7-cause"],
  "rw-plurals-and-possessives": ["g8-owner", "g8-its", "g8-noun"],
  "rw-pronoun-agreement": ["g8-match", "g8-its", "g8-who"],
  "rw-subject-verb-agreement": ["g9-and", "g9-skip", "g9-each"],
  "rw-verb-tense": ["g9-stay", "g9-has", "g9-had"],
  "rw-modifier-placement": ["g10-beside", "g10-compare"],
};

/** The domain whose page lists the ten. */
export const GRAMMAR_DOMAIN = "Standard English Conventions";

const BY_ID = new Map(GRAMMAR.map((g) => [g.id, g]));
export const grammarLesson = (id: string) => BY_ID.get(id);
export const isGrammarId = (id: string) => BY_ID.has(id);

/** The grammar lesson a rule belongs to: "g7-link" to "grammar-7". */
export const lessonOfRule = (rule: string) => `grammar-${rule.slice(1, rule.indexOf("-"))}`;

const LOADERS: Record<string, () => Promise<{ default: Part[] }>> = {
  "grammar-1": () => import("./grammar-1"),
  "grammar-2": () => import("./grammar-2"),
  "grammar-3": () => import("./grammar-3"),
  "grammar-4": () => import("./grammar-4"),
  "grammar-5": () => import("./grammar-5"),
  "grammar-6": () => import("./grammar-6"),
  "grammar-7": () => import("./grammar-7"),
  "grammar-8": () => import("./grammar-8"),
  "grammar-9": () => import("./grammar-9"),
  "grammar-10": () => import("./grammar-10"),
};

/** A grammar lesson's rules with their steps. */
export async function grammarParts(id: string): Promise<Part[]> {
  return (await LOADERS[id]?.())?.default ?? [];
}
