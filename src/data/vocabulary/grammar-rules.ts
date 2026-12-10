// The grammar deck's cards (src/lib/vocabulary/flashcards.ts), one per rule. The founder asked on 2026-12-10
// that the rules follow The Critical Reader, Erica Meltzer's SAT grammar book: "base all the rules off of
// critical reader rules". The set of topics, and their order, follows the topics that book covers (joining
// sentences, commas around extra information, colons and dashes, apostrophes, agreement, tense, modifiers,
// parallel structure, transitions, wordiness and so on). Every rule and every example here is written in
// our own words; nothing is copied from the book.
// Each rule also names the bank skill it serves (src/lib/skills/ids72.ts): all twelve Standard English
// Conventions skills, plus transitions, are covered.

export interface GrammarRule {
  id: string;
  /** The topic the rule belongs to, in the order the deck shows them. */
  topic: string;
  /** The bank skill the rule serves (src/lib/skills/ids72.ts). */
  skillId: string;
  /** The rule's name, the card's front. */
  name: string;
  /** The rule in plain words, one or two short sentences: the card's back. */
  rule: string;
  /** A short sentence that follows the rule. */
  example: string;
}

const BOUNDARIES = "rw-sentence-boundaries";
const LINKING = "rw-linking-clauses";
const EXTRA = "rw-essential-and-extra-details";
const COLONS = "rw-colons-and-dashes";
const SERIES = "rw-lists-and-series";
const UNNEEDED = "rw-unneeded-punctuation";
const AGREE = "rw-subject-verb-agreement";
const PRONOUN = "rw-pronoun-agreement";
const FORMS = "rw-verb-forms";
const TENSE = "rw-verb-tense";
const MODIFIER = "rw-modifier-placement";
const POSSESSIVE = "rw-plurals-and-possessives";

export const GRAMMAR_RULES: readonly GrammarRule[] = [
  // ---- Sentences and fragments ----
  {
    id: "fragment-needs-subject-verb",
    topic: "Sentences and fragments",
    skillId: FORMS,
    name: "A full sentence",
    rule: "A full sentence needs a subject and a main verb, and it must make sense on its own.",
    example: "The library closes at six.",
  },
  {
    id: "fragment-ing-not-a-verb",
    topic: "Sentences and fragments",
    skillId: FORMS,
    name: "-ing is not a main verb",
    rule: "A word ending in -ing cannot be the main verb by itself. It needs is, was or another helper, or a real verb elsewhere.",
    example: "The river was rising all night.",
  },
  {
    id: "fragment-to-not-a-verb",
    topic: "Sentences and fragments",
    skillId: FORMS,
    name: "To + verb is not a main verb",
    rule: "A form like to build cannot be the main verb. The sentence still needs a real verb.",
    example: "The town voted to build a bridge.",
  },
  {
    id: "fragment-subordinate-alone",
    topic: "Sentences and fragments",
    skillId: LINKING,
    name: "A because clause alone",
    rule: "A clause that starts with because, although, when or since cannot stand alone. Attach it to a full sentence.",
    example: "Although the roads were icy, the bus ran on time.",
  },
  {
    id: "fragment-which-who-alone",
    topic: "Sentences and fragments",
    skillId: LINKING,
    name: "A which clause alone",
    rule: "A clause that starts with which or who describes something else. It cannot be a sentence by itself.",
    example: "She found the letter, which had been hidden for years.",
  },

  // ---- Joining and separating sentences ----
  {
    id: "join-period-semicolon",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "Period equals semicolon",
    rule: "Between two full sentences, a period and a semicolon do the same job. If one works, so does the other.",
    example: "The storm passed; the sky turned clear.",
  },
  {
    id: "join-comma-splice",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "Comma splice",
    rule: "A comma by itself can never join two full sentences.",
    example: "The bus was late, so we walked.",
  },
  {
    id: "join-comma-fanboys",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "Comma + and, but, so",
    rule: "Two full sentences can be joined by a comma plus and, but, so, or, nor, for or yet.",
    example: "The test was long, but the room was quiet.",
  },
  {
    id: "join-run-on",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "Run-on",
    rule: "Two full sentences with nothing between them are a run-on. Add a period, a semicolon or a comma plus and or but.",
    example: "The store closed early. The owner went home.",
  },
  {
    id: "join-however",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "However between sentences",
    rule: "Words like however and therefore cannot join sentences with a comma. Put a period or semicolon before them and a comma after.",
    example: "The plan was bold; however, it worked.",
  },
  {
    id: "join-no-double",
    topic: "Joining and separating sentences",
    skillId: BOUNDARIES,
    name: "Semicolon + and",
    rule: "Do not use a semicolon and a joining word like and or but together. Use one or the other.",
    example: "The lake froze, and the children skated.",
  },

  // ---- Commas around extra information ----
  {
    id: "extra-two-commas",
    topic: "Commas around extra information",
    skillId: EXTRA,
    name: "Extra information",
    rule: "Information the sentence can lose goes between two commas. Cross it out and the sentence should still work.",
    example: "The bridge, built in 1890, still carries cars.",
  },
  {
    id: "extra-matching-marks",
    topic: "Commas around extra information",
    skillId: EXTRA,
    name: "Matching marks",
    rule: "Extra information starts and ends with the same mark: two commas, two dashes or two parentheses. Never mix them.",
    example: "The author — a former nurse — wrote about her hospital years.",
  },
  {
    id: "extra-essential",
    topic: "Commas around extra information",
    skillId: EXTRA,
    name: "Needed information",
    rule: "Information that tells you which one gets no commas, because the sentence needs it.",
    example: "The student who won the prize spoke first.",
  },
  {
    id: "extra-that-which",
    topic: "Commas around extra information",
    skillId: EXTRA,
    name: "That or which",
    rule: "That starts needed information and takes no comma. Which starts extra information and follows a comma.",
    example: "The car that I bought is blue. My car, which is blue, is parked outside.",
  },
  {
    id: "extra-title-before-name",
    topic: "Commas around extra information",
    skillId: EXTRA,
    name: "Title before a name",
    rule: "A short label right before a name, like the painter or chemist, takes no comma before the name.",
    example: "The chemist Marie Curie won two Nobel Prizes.",
  },
  {
    id: "extra-opening-phrase",
    topic: "Commas around extra information",
    skillId: LINKING,
    name: "Opening phrase",
    rule: "When a clause or phrase opens the sentence, put a comma after it, before the main sentence starts.",
    example: "Because the road was icy, the school opened late.",
  },
  {
    id: "extra-because-last",
    topic: "Commas around extra information",
    skillId: LINKING,
    name: "Because at the end",
    rule: "When the because or when part comes last, it usually takes no comma.",
    example: "The school opened late because the road was icy.",
  },

  // ---- Comma mistakes ----
  {
    id: "comma-subject-verb",
    topic: "Comma mistakes",
    skillId: UNNEEDED,
    name: "Subject and verb",
    rule: "Never put a single comma between a subject and its verb, even when the subject is long.",
    example: "The scientists who studied the reef found new species.",
  },
  {
    id: "comma-verb-object",
    topic: "Comma mistakes",
    skillId: UNNEEDED,
    name: "Verb and what follows",
    rule: "Never put a comma between a verb and what it acts on, or right after a word like of, to or in.",
    example: "The report described the results of the study.",
  },
  {
    id: "comma-two-things",
    topic: "Comma mistakes",
    skillId: UNNEEDED,
    name: "Two things joined by and",
    rule: "When and joins just two words or phrases, not two full sentences, no comma goes before and.",
    example: "She sanded the table and painted the chairs.",
  },
  {
    id: "comma-such-as",
    topic: "Comma mistakes",
    skillId: UNNEEDED,
    name: "Such as",
    rule: "Put a comma before such as, never after it.",
    example: "She grows herbs, such as basil and mint.",
  },
  {
    id: "comma-no-rule",
    topic: "Comma mistakes",
    skillId: UNNEEDED,
    name: "When in doubt, leave it out",
    rule: "If no rule calls for a comma, leave it out. A pause when you read aloud is not a reason.",
    example: "The old map showed a road that no longer exists.",
  },

  // ---- Colons and dashes ----
  {
    id: "colon-full-sentence-before",
    topic: "Colons and dashes",
    skillId: COLONS,
    name: "Colon",
    rule: "A colon needs a full sentence before it. After it comes a list, an example or an explanation.",
    example: "The garden needed one thing: rain.",
  },
  {
    id: "colon-not-after-verb",
    topic: "Colons and dashes",
    skillId: COLONS,
    name: "No colon after include",
    rule: "Never put a colon right after such as, including, or a verb like are or include.",
    example: "The kit includes a map, a lamp and a rope.",
  },
  {
    id: "dash-single",
    topic: "Colons and dashes",
    skillId: COLONS,
    name: "One dash",
    rule: "A single dash can do a colon's job: a full sentence, then a dash, then the explanation.",
    example: "There was only one choice left — wait for the rain to stop.",
  },
  {
    id: "dash-pair",
    topic: "Colons and dashes",
    skillId: COLONS,
    name: "Two dashes",
    rule: "A pair of dashes works like a pair of commas around extra information.",
    example: "The painting — her largest — hangs in the hall.",
  },

  // ---- Semicolons and lists ----
  {
    id: "series-commas",
    topic: "Lists",
    skillId: SERIES,
    name: "Plain list",
    rule: "Separate the items in a list with commas.",
    example: "We packed bread, cheese and apples.",
  },
  {
    id: "series-semicolons",
    topic: "Lists",
    skillId: SERIES,
    name: "Commas inside items",
    rule: "When the items already have commas inside them, separate the items with semicolons.",
    example: "The tour stops in Austin, Texas; Denver, Colorado; and Boise, Idaho.",
  },
  {
    id: "series-same-mark",
    topic: "Lists",
    skillId: SERIES,
    name: "One mark throughout",
    rule: "Use the same mark between every pair of items, and no mark between the last item and the verb.",
    example: "Oak, maple and birch grow on the hill.",
  },

  // ---- Apostrophes ----
  {
    id: "apostrophe-plural",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Plural, no owner",
    rule: "A plural that owns nothing takes no apostrophe.",
    example: "The farmers sold apples.",
  },
  {
    id: "apostrophe-one-owner",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "One owner",
    rule: "One owner takes an apostrophe, then s.",
    example: "The farmer's truck was red.",
  },
  {
    id: "apostrophe-many-owners",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Many owners",
    rule: "A plural owner ending in s takes the apostrophe after the s.",
    example: "The farmers' trucks lined the road.",
  },
  {
    id: "apostrophe-irregular",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Children's, women's",
    rule: "A plural that does not end in s takes an apostrophe, then s.",
    example: "The children's books were on the low shelf.",
  },
  {
    id: "apostrophe-its",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Its or it's",
    rule: "Its means belonging to it. It's means it is or it has.",
    example: "The dog wagged its tail. It's a sunny day.",
  },
  {
    id: "apostrophe-their",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Their, there, they're",
    rule: "Their shows ownership, there is a place, and they're means they are.",
    example: "They're bringing their maps over there.",
  },
  {
    id: "apostrophe-whose",
    topic: "Apostrophes",
    skillId: POSSESSIVE,
    name: "Whose or who's",
    rule: "Whose shows ownership. Who's means who is or who has.",
    example: "The poet whose book won is the one who's speaking.",
  },

  // ---- Subject-verb agreement ----
  {
    id: "agree-find-subject",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "Find the real subject",
    rule: "Cross out the of phrase or extra information between the subject and the verb, then match the verb to what is left.",
    example: "The box of old letters is in the attic.",
  },
  {
    id: "agree-one-or-more",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "One or more",
    rule: "A singular subject takes is, has or a verb ending in s. A plural subject takes are, have or a verb with no s.",
    example: "The bird sings. The birds sing.",
  },
  {
    id: "agree-each-every",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "Each and every",
    rule: "Each, every, either, neither and one of are singular, so they take a singular verb.",
    example: "Each of the players has a locker.",
  },
  {
    id: "agree-and-or",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "And, or, nor",
    rule: "Two subjects joined by and are plural. With or or nor, match the verb to the subject closer to it.",
    example: "Neither the coach nor the players were ready.",
  },
  {
    id: "agree-group",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "Group nouns",
    rule: "A group like a team, a company or a committee counts as one and takes a singular verb.",
    example: "The committee meets every Friday.",
  },
  {
    id: "agree-verb-first",
    topic: "Subject-verb agreement",
    skillId: AGREE,
    name: "Verb before subject",
    rule: "When the verb comes before the subject, as after there or here, find the subject after it and match that.",
    example: "There are three reasons for the delay.",
  },

  // ---- Pronouns ----
  {
    id: "pronoun-match",
    topic: "Pronoun agreement",
    skillId: PRONOUN,
    name: "Match the noun",
    rule: "A pronoun must match the noun it stands for: it and its for one thing, they and their for more than one.",
    example: "The farmers sold their apples.",
  },
  {
    id: "pronoun-group-its",
    topic: "Pronoun agreement",
    skillId: PRONOUN,
    name: "A group is an it",
    rule: "A company, team, school or country is one thing, so it takes it and its, not they and their.",
    example: "The team won its first game.",
  },
  {
    id: "pronoun-clear",
    topic: "Pronoun agreement",
    skillId: PRONOUN,
    name: "Clear pronoun",
    rule: "A pronoun must point to one clear noun. If it could mean two things, name the noun.",
    example: "When Ana called Rosa, Rosa was at work.",
  },
  {
    id: "pronoun-who-which",
    topic: "Pronoun agreement",
    skillId: PRONOUN,
    name: "Who or which",
    rule: "Use who for people and which or that for things.",
    example: "The pilot who flew the plane thanked the crew.",
  },
  {
    id: "pronoun-case",
    topic: "Pronoun agreement",
    skillId: PRONOUN,
    name: "I or me",
    rule: "Take the other person out of the pair and read it again: the word that sounds right alone is right in the pair.",
    example: "The coach gave the award to Sam and me.",
  },

  // ---- Verb tense ----
  {
    id: "tense-match",
    topic: "Verb tense",
    skillId: TENSE,
    name: "Keep the tense",
    rule: "Keep the verbs in the same tense as the rest of the passage unless the time changes.",
    example: "She opened the door and stepped outside.",
  },
  {
    id: "tense-time-words",
    topic: "Verb tense",
    skillId: TENSE,
    name: "Time words",
    rule: "Dates and words like yesterday, now or next year tell you the tense.",
    example: "In 1920, the town built a library.",
  },
  {
    id: "tense-has-have",
    topic: "Verb tense",
    skillId: TENSE,
    name: "Has or have",
    rule: "Has or have plus a past form shows something that started in the past and is still true, often with since or for.",
    example: "She has studied piano since she was six.",
  },
  {
    id: "tense-had",
    topic: "Verb tense",
    skillId: TENSE,
    name: "Had",
    rule: "Had plus a past form shows the earlier of two past events.",
    example: "By the time we arrived, the movie had started.",
  },
  {
    id: "tense-irregular",
    topic: "Verb tense",
    skillId: FORMS,
    name: "Had gone, not had went",
    rule: "After has, have or had, use the past participle: gone, begun, written, not went, began, wrote.",
    example: "The bell had rung before we sat down.",
  },

  // ---- Modifiers ----
  {
    id: "modifier-opening",
    topic: "Modifiers",
    skillId: MODIFIER,
    name: "Opening phrase",
    rule: "A describing phrase at the start of a sentence describes the noun right after the comma. Put that noun there.",
    example: "Walking to school, Maya got soaked by the rain.",
  },
  {
    id: "modifier-possessive",
    topic: "Modifiers",
    skillId: MODIFIER,
    name: "Possessive trap",
    rule: "The chef's dishes are not the chef. A phrase about a person must be followed by the person, not by something they own.",
    example: "Trained in Paris, the chef makes delicate pastries.",
  },
  {
    id: "modifier-next-to",
    topic: "Modifiers",
    skillId: MODIFIER,
    name: "Close to what it describes",
    rule: "Put a describing word or phrase right next to the thing it describes.",
    example: "She found a ring with a green stone in the drawer.",
  },

  // ---- Parallel structure ----
  {
    id: "parallel-list",
    topic: "Parallel structure",
    skillId: FORMS,
    name: "Lists match",
    rule: "Every item in a list takes the same form: all -ing words, all to words, or all plain verbs.",
    example: "The team will plan, build and test the robot.",
  },
  {
    id: "parallel-pairs",
    topic: "Parallel structure",
    skillId: FORMS,
    name: "Word pairs",
    rule: "Some words come in fixed pairs: either and or, neither and nor, not only and but also, both and and.",
    example: "The museum is not only free but also open late.",
  },
  {
    id: "parallel-compare",
    topic: "Parallel structure",
    skillId: PRONOUN,
    name: "Compare like with like",
    rule: "Compare a thing to the same kind of thing. Use that of or those of to keep it fair.",
    example: "The climate of Peru is warmer than that of Chile.",
  },

  // ---- Transitions ----
  {
    id: "transition-same-way",
    topic: "Transitions",
    skillId: "rw-transitions-adding-on",
    name: "Same direction",
    rule: "When the next sentence adds a point in the same direction, use a word like also, moreover or furthermore.",
    example: "The park is large. Moreover, it is free to enter.",
  },
  {
    id: "transition-example",
    topic: "Transitions",
    skillId: "rw-transitions-adding-on",
    name: "An example",
    rule: "When the next sentence gives an example of the one before, use for example or for instance.",
    example: "Some birds travel far. For instance, the arctic tern flies pole to pole.",
  },
  {
    id: "transition-contrast",
    topic: "Transitions",
    skillId: "rw-transitions-contrast",
    name: "Opposite direction",
    rule: "When the next sentence turns against the one before, use however, but, yet or nevertheless.",
    example: "The trail was steep. However, the view made it worth it.",
  },
  {
    id: "transition-cause",
    topic: "Transitions",
    skillId: "rw-transitions-cause-and-sequence",
    name: "Cause and result",
    rule: "When the next sentence is a result of the one before, use therefore, thus or as a result.",
    example: "The bridge was closed. As a result, traffic moved slowly.",
  },
  {
    id: "transition-sequence",
    topic: "Transitions",
    skillId: "rw-transitions-cause-and-sequence",
    name: "Order in time",
    rule: "When the next sentence happens later, use then, next, later or finally.",
    example: "First, mix the flour. Then, add the eggs.",
  },
  {
    id: "transition-read-both",
    topic: "Transitions",
    skillId: "rw-transitions-contrast",
    name: "Read both sides",
    rule: "Before you pick a transition, read the sentence before and after and decide whether the idea continues, turns or follows.",
    example: "Sales fell in spring. By fall, however, they had recovered.",
  },

  // ---- Saying it once ----
  {
    id: "concise-redundant",
    topic: "Saying it once",
    skillId: UNNEEDED,
    name: "No repeats",
    rule: "Do not say the same thing twice. If two words mean the same, cut one.",
    example: "The results were final.",
  },
  {
    id: "concise-shorter",
    topic: "Saying it once",
    skillId: UNNEEDED,
    name: "Shorter is often right",
    rule: "When two choices say the same thing correctly, the shorter one is usually better.",
    example: "The council agreed to the plan.",
  },
];
