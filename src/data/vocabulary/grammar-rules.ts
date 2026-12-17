// The grammar deck's rule cards: Standard English Conventions, one card per rule (founder's flashcard
// spec, 2026-11-23: "Also grammar rules"). Each rule is taken from that skill's lesson
// (src/lib/lessons/skills/<skillId>.ts, its `idea` and `rules`), said again as one plain sentence.
// The deck's "fix this sentence" cards are built from the same lessons' worked examples
// (src/lib/vocabulary/grammar-deck.ts), so they never drift from what the lessons teach.

export interface GrammarRule {
  id: string;
  /** One of the twelve Standard English Conventions skills (src/lib/skills/ids72.ts). */
  skillId: string;
  /** The rule's name, the card's front. */
  name: string;
  /** The rule in one plain sentence, the card's back. */
  rule: string;
  /** A short sentence that follows the rule. */
  example: string;
}

export const GRAMMAR_RULES: readonly GrammarRule[] = [
  // Boundaries: sentences
  {
    id: "boundaries-full-full",
    skillId: "rw-sentence-boundaries",
    name: "Two full sentences",
    rule: "Join two full sentences with a period, a semicolon, or a comma plus and, but or so.",
    example: "The tide went out at noon; the children searched the rocks.",
  },
  {
    id: "boundaries-comma-splice",
    skillId: "rw-sentence-boundaries",
    name: "Comma splice",
    rule: "A comma alone can never join two full sentences.",
    example: "The bus was late, so we walked.",
  },
  {
    id: "boundaries-run-on",
    skillId: "rw-sentence-boundaries",
    name: "Run-on",
    rule: "Two full sentences with no mark between them are a run-on, so add a strong joint.",
    example: "The store closed early. The owner went home.",
  },
  {
    id: "boundaries-cover-test",
    skillId: "rw-sentence-boundaries",
    name: "Cover the mark",
    rule: "Cover the mark and read each side alone; if one side cannot stand alone, no period or semicolon goes there.",
    example: "After the storm passed, the hikers left the cabin.",
  },
  // Linking clauses
  {
    id: "linking-dependent-first",
    skillId: "rw-linking-clauses",
    name: "Dependent clause first",
    rule: "When a clause starting with a word like although, because or when comes first, put a comma after it.",
    example: "Because the road was icy, the school opened late.",
  },
  {
    id: "linking-dependent-last",
    skillId: "rw-linking-clauses",
    name: "Dependent clause last",
    rule: "When the because or when clause comes last, you usually need no mark before it.",
    example: "The school opened late because the road was icy.",
  },
  {
    id: "linking-no-period",
    skillId: "rw-linking-clauses",
    name: "No period or semicolon",
    rule: "Never put a period or a semicolon between a dependent clause and its main clause.",
    example: "Although it rained, the game went on.",
  },
  {
    id: "linking-which-who",
    skillId: "rw-linking-clauses",
    name: "Which and who",
    rule: "A which or who clause describes the noun right before it.",
    example: "The painter, who lived in Ohio, sold her first work at twenty.",
  },
  // Nonessential elements
  {
    id: "extra-matching-marks",
    skillId: "rw-essential-and-extra-details",
    name: "Extra detail",
    rule: "A detail the sentence can lose gets the same mark on both sides: two commas, two dashes or two parentheses.",
    example: "The bridge, built in 1890, still carries cars.",
  },
  {
    id: "extra-essential",
    skillId: "rw-essential-and-extra-details",
    name: "Essential detail",
    rule: "A detail that tells you which one is essential and takes no commas.",
    example: "The student who won the prize spoke first.",
  },
  {
    id: "extra-label",
    skillId: "rw-essential-and-extra-details",
    name: "Label before a name",
    rule: "A title right before a name, like painter or doctor, takes no commas.",
    example: "Painter Frida Kahlo was born in Mexico City.",
  },
  // Colons and dashes
  {
    id: "colon-full-sentence",
    skillId: "rw-colons-and-dashes",
    name: "Colon",
    rule: "A colon needs a full sentence before it, and then gives a list, an example or an explanation.",
    example: "The garden needed one thing: rain.",
  },
  {
    id: "colon-not-after-such-as",
    skillId: "rw-colons-and-dashes",
    name: "No colon after such as",
    rule: "Never put a colon right after such as, including, or a verb like are or include.",
    example: "The kit includes a map, a lamp and a rope.",
  },
  {
    id: "colon-dash",
    skillId: "rw-colons-and-dashes",
    name: "Dashes",
    rule: "One dash can do a colon's job, and a pair of dashes works like a pair of commas.",
    example: "She had one goal for the year: to finish the novel.",
  },
  {
    id: "colon-semicolon",
    skillId: "rw-colons-and-dashes",
    name: "Semicolon",
    rule: "A semicolon needs a full sentence on both sides.",
    example: "The museum opened at nine; the line had formed at seven.",
  },
  // Items in a series
  {
    id: "series-commas",
    skillId: "rw-lists-and-series",
    name: "Plain list",
    rule: "Split the items in a list with commas.",
    example: "We packed bread, cheese, and apples.",
  },
  {
    id: "series-semicolons",
    skillId: "rw-lists-and-series",
    name: "Commas inside items",
    rule: "When an item already has a comma inside it, split the items with semicolons.",
    example: "The tour visits Austin, Texas; Denver, Colorado; and Boise, Idaho.",
  },
  {
    id: "series-same-mark",
    skillId: "rw-lists-and-series",
    name: "Same mark throughout",
    rule: "Use the same mark between every pair of items, and none between the last item and the verb.",
    example: "Oak, maple and birch grow on the hill.",
  },
  // Unnecessary punctuation
  {
    id: "unneeded-subject-verb",
    skillId: "rw-unneeded-punctuation",
    name: "Subject and verb",
    rule: "Never put a mark between a subject and its verb, even when the subject is long.",
    example: "The scientists who studied the ancient reef found new species.",
  },
  {
    id: "unneeded-verb-object",
    skillId: "rw-unneeded-punctuation",
    name: "Verb and what follows",
    rule: "Never put a mark between a verb and what it acts on, or between of or to and what follows.",
    example: "The report described the results of the study.",
  },
  {
    id: "unneeded-no-rule",
    skillId: "rw-unneeded-punctuation",
    name: "No rule, no mark",
    rule: "If no rule asks for a mark, leave it out; a pause for breath is not a reason.",
    example: "The old map showed a road that no longer exists.",
  },
  // Subject-verb agreement
  {
    id: "agreement-real-subject",
    skillId: "rw-subject-verb-agreement",
    name: "Find the real subject",
    rule: "Cross out of phrases and extra parts, then match the verb to the subject that is left.",
    example: "The box of old letters is in the attic.",
  },
  {
    id: "agreement-singular-plural",
    skillId: "rw-subject-verb-agreement",
    name: "One or more",
    rule: "One thing takes is, has or shows; more than one takes are, have or show.",
    example: "The bird sings. The birds sing.",
  },
  {
    id: "agreement-each-every",
    skillId: "rw-subject-verb-agreement",
    name: "Each, every, one of",
    rule: "Each, every and one of are singular, so they take a singular verb.",
    example: "Each of the players has a locker.",
  },
  {
    id: "agreement-and-or",
    skillId: "rw-subject-verb-agreement",
    name: "And, or, nor",
    rule: "And joins two subjects into a plural; with or or nor, match the subject nearer the verb.",
    example: "Neither the coach nor the players were ready.",
  },
  // Pronoun-antecedent agreement
  {
    id: "pronoun-match",
    skillId: "rw-pronoun-agreement",
    name: "Match the noun",
    rule: "A pronoun must match the noun it stands for: it or its for one, they or their for more than one.",
    example: "The farmers sold their apples.",
  },
  {
    id: "pronoun-group",
    skillId: "rw-pronoun-agreement",
    name: "A group is one",
    rule: "A group like a team, company or city counts as one thing and takes it and its.",
    example: "The team won its first game.",
  },
  {
    id: "pronoun-its",
    skillId: "rw-pronoun-agreement",
    name: "Its or it's",
    rule: "Its means belonging to it; it's means it is.",
    example: "The dog wagged its tail. It's a sunny day.",
  },
  // Verb forms
  {
    id: "forms-main-verb",
    skillId: "rw-verb-forms",
    name: "Main verb",
    rule: "Every sentence needs a full main verb, like guides or guided, that tells what the subject does.",
    example: "The ranger guided the hikers.",
  },
  {
    id: "forms-never-alone",
    skillId: "rw-verb-forms",
    name: "Never alone",
    rule: "A form with -ing, to or having cannot be the main verb on its own.",
    example: "The ranger, having walked all day, rested.",
  },
  {
    id: "forms-parallel",
    skillId: "rw-verb-forms",
    name: "Lists keep one form",
    rule: "In a list or a pair, every verb takes the same form.",
    example: "The team will plan, build and test the robot.",
  },
  // Verb tense
  {
    id: "tense-time-words",
    skillId: "rw-verb-tense",
    name: "Time words",
    rule: "Pick the tense that fits the time words and the other verbs around it.",
    example: "In 1920, the town built a library.",
  },
  {
    id: "tense-present-perfect",
    skillId: "rw-verb-tense",
    name: "Has or have",
    rule: "Has or have links the past to now, often with since.",
    example: "She has studied piano since she was six.",
  },
  {
    id: "tense-past-perfect",
    skillId: "rw-verb-tense",
    name: "Had",
    rule: "Had marks the earlier of two past events.",
    example: "By the time we arrived, the movie had started.",
  },
  // Subject-modifier placement
  {
    id: "modifier-after-comma",
    skillId: "rw-modifier-placement",
    name: "Opening phrase",
    rule: "A phrase that opens a sentence describes the noun right after the comma.",
    example: "Walking to school, Maya got soaked by the rain.",
  },
  {
    id: "modifier-possessive",
    skillId: "rw-modifier-placement",
    name: "Possessive trap",
    rule: "The chef's dishes is not the chef, so a phrase about the chef cannot come before it.",
    example: "Trained in Paris, the chef makes delicate pastries.",
  },
  // Plurals and possessives
  {
    id: "possessive-plural",
    skillId: "rw-plurals-and-possessives",
    name: "Plain plural",
    rule: "A plural that owns nothing takes no apostrophe.",
    example: "The farmers sold apples.",
  },
  {
    id: "possessive-one-owner",
    skillId: "rw-plurals-and-possessives",
    name: "One owner",
    rule: "One owner takes an apostrophe and then s.",
    example: "The farmer's truck was red.",
  },
  {
    id: "possessive-many-owners",
    skillId: "rw-plurals-and-possessives",
    name: "Many owners",
    rule: "Many owners take s and then an apostrophe.",
    example: "The farmers' trucks lined the road.",
  },
  {
    id: "possessive-pronouns",
    skillId: "rw-plurals-and-possessives",
    name: "Pronouns that own",
    rule: "Its, their and whose show ownership with no apostrophe; it's, they're and who's are short forms.",
    example: "Their house is the one whose door is blue.",
  },
];
