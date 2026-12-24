// Grammar and word problems a part at a time (founder, 2026-12-23): the pieces of the sentence that decide
// the answer take a color, and so do the phrases that turn into the pieces of an equation.
import modifier from "../explanation-layouts/skills/rw-modifier-placement.json";
import boundary from "../explanation-layouts/skills/rw-sentence-boundaries.json";
import boxes from "../explanation-layouts/skills/m-systems-in-context.json";
import { bare, cut, type Lesson } from "./types";

/** Punctuation: the two complete sentences the blank has to join. */
export const PUNCTUATION: Lesson = {
  name: "Punctuation",
  sample: bare(boundary, { title: "A used press" }),
  classes: { A: "comma", B: "“and”", C: "nothing", D: "comma + “and”" },
  passage: [
    [
      ...cut(
        "{when:When Marisol Etxeberria could not find anyone to print posters for her band,} {one:she bought a used press and set it up in the back of her father's} "
      ),
      { blank: true },
      ...cut(
        " {two:within three years the press was printing posters for every concert hall in the city}."
      ),
    ],
  ],
  wrong: {
    A: {
      say: "A comma alone cannot join two complete sentences. The {1:words before the blank} and the {2:words after the blank} can each stand alone, so the comma needs a joining word such as “and.”",
      at: { tint: { one: 1, two: 2 }, fill: "bakery," },
    },
    B: {
      say: "“And” needs a comma when the word joins two complete sentences. The {1:words before the blank} and the {2:words after the blank} can each stand alone, and choice B has no comma.",
      at: { tint: { one: 1, two: 2 }, fill: "bakery and" },
    },
    C: {
      say: "Choice C puts nothing between two complete sentences. The {1:words before the blank} and the {2:words after the blank} can each stand alone, so the two sentences run together.",
      at: { tint: { one: 1, two: 2 }, fill: "bakery" },
    },
  },
  stops: [
    {
      lead: "Check the words before the blank",
      say: "The {1:words before the blank} have a subject, “she,” and the verbs “bought” and “set.” With “bakery” at the end, the words are a complete sentence. The opening “When” clause cannot stand alone and only tells why she bought the press.",
      tint: { one: 1 },
      gray: ["when"],
    },
    {
      lead: "Check the words after the blank",
      say: "The {2:words after the blank} have a subject, “the press,” and a verb, “was printing.” The words are also a complete sentence.",
      tint: { one: 1, two: 2 },
      gray: ["when"],
    },
    {
      lead: "Join the two complete sentences",
      say: "A comma with a joining word such as “and” can join two complete sentences. A comma alone, “and” alone, or nothing at all is an error, so choices A, B, and C are out and choice D is correct.",
      tint: { one: 1, two: 2 },
      gray: ["when"],
      fill: "bakery, and",
      out: ["A", "B", "C"],
    },
  ],
  next: "Check whether the words on each side of the punctuation can stand alone. If both sides can, look for a period, a semicolon, or a comma with a joining word such as “and.” A colon or a dash also works when the second sentence explains the first.",
};

/** A modifier: who the opening phrase describes, and the noun each choice puts next to it. */
export const MODIFIER: Lesson = {
  name: "Modifier",
  sample: bare(modifier, { title: "Quiet telescopes" }),
  passage: [
    [
      ...cut("{who:Trained as a watchmaker before she ever studied the night sky}, "),
      { blank: true },
      ...cut(
        " Astronomers who used them could follow a star for hours without hearing a single click."
      ),
    ],
  ],
  choices: {
    A: cut("{a1:the gears} in Josefina Arrieta's telescopes turned in near silence."),
    B: cut(
      "{b1:telescopes} with gears that turned in near silence were built by Josefina Arrieta."
    ),
    C: cut("{c1:Josefina Arrieta} built telescopes whose gears turned in near silence."),
    D: cut("{d1:Josefina Arrieta's telescopes} had gears that turned in near silence."),
  },
  wrong: {
    A: {
      say: "The first noun after the comma is “gears,” so the sentence says that the gears were {1:trained as a watchmaker}, but only a person can be trained as a watchmaker.",
      at: { tint: { who: 1, a1: "no" } },
    },
    B: {
      say: "The first noun after the comma is “telescopes,” so the sentence says that the telescopes were {1:trained as a watchmaker}. Josefina Arrieta comes too late in the sentence.",
      at: { tint: { who: 1, b1: "no" } },
    },
    D: {
      say: "Choice D begins with Josefina Arrieta's name, but “Josefina Arrieta's” only tells whose telescopes they were. The sentence says that the telescopes were {1:trained as a watchmaker}.",
      at: { tint: { who: 1, d1: "no" } },
    },
  },
  stops: [
    {
      lead: "Ask who the opening phrase describes",
      say: "The opening phrase describes a person who was {1:trained as a watchmaker}, so the sentence has to name that person right after the comma.",
      tint: { who: 1 },
    },
    {
      lead: "Check who or what each choice names first",
      say: "Choice A starts with gears, and choice B starts with telescopes. In choice D, “Josefina Arrieta's” only tells whose telescopes are meant, so the noun is still “telescopes.” Gears and telescopes cannot be {1:trained as a watchmaker}, so choices A, B, and D are out.",
      tint: { who: 1, a1: "no", b1: "no", c1: 1, d1: "no" },
      out: ["A", "B", "D"],
    },
    {
      lead: "Check the choice that is left",
      say: "Choice C names {1:Josefina Arrieta} right after the comma, and Josefina Arrieta is the person who was {1:trained as a watchmaker}. Choice C is correct.",
      tint: { who: 1, c1: 1 },
      fill: "Josefina Arrieta built telescopes whose gears turned in near silence.",
      out: ["A", "B", "D"],
    },
  ],
  next: "When a sentence opens with a describing phrase and a comma, ask who or what the phrase describes. Choose the answer that names that person or object right after the comma. A possessive such as “Arrieta's” does not name the person.",
};

/** A word problem: each phrase and its piece of the equation share a color, and the calculator solves. */
export const WORDS: Lesson = {
  name: "Word problem",
  sample: bare(boxes, {
    title: "Boxes of calendars",
    choices: ["\\(14\\)", "\\(24\\)", "\\(25\\)", "\\(39\\)"],
    correct: "A",
    picked: "C",
  }),
  stem: cut(
    "A print shop packs calendars in {small:small boxes that hold 8 calendars each} and {large:large boxes that hold 20 calendars each}. On Friday, the shop filled {boxes:39 boxes} with {total:a total of 480 calendars}. How many {ask:large boxes} did the shop fill?"
  ),
  wrong: {
    B: {
      say: "Dividing 480 by 20 gives 24, but that division treats every box as a {2:large box}. The shop also filled {1:small boxes}.",
      at: { tint: { small: 1, large: 2, total: 3 } },
    },
    C: {
      say: "Choice C is the number of {1:small boxes}. The question asks for the number of {2:large boxes}.",
      at: { tint: { small: 1, large: 2, ask: 2 } },
    },
    D: {
      say: "Choice D is the number of {3:boxes in all}, both small and large. The question asks for only the {2:large boxes}.",
      at: { tint: { boxes: 3, ask: 2 } },
    },
  },
  stops: [
    {
      math: "{1:\\(x\\)} \\(+\\) {2:\\(y\\)} \\(=\\) {3:\\(39\\)}",
      say: "Let \\(x\\) be the number of {1:small boxes} and \\(y\\) the number of {2:large boxes}. The shop filled {3:39 boxes} in all.",
      tint: { small: 1, large: 2, boxes: 3 },
    },
    {
      math: "{1:\\(8x\\)} \\(+\\) {2:\\(20y\\)} \\(=\\) {3:\\(480\\)}",
      say: "Each {1:small box holds 8} calendars and each {2:large box holds 20}. The boxes hold {3:480 calendars} in all.",
      tint: { small: 1, large: 2, total: 3 },
    },
    {
      math: "\\(8x+8y=312\\)",
      say: "Multiply the first equation by 8, so that both equations have \\(8x\\).",
    },
    {
      math: "\\(12y=168\\)",
      say: "Subtract the new equation from the second equation to eliminate \\(x\\).",
    },
    {
      math: "{2:\\(y\\)} \\(=14\\)",
      say: "Divide both sides by 12. The shop filled 14 {2:large boxes}, so choice A is correct.",
      tint: { ask: 2 },
    },
  ],
  next: "Turn each fact that connects the two unknown numbers into one equation. Then graph both equations on the calculator, tap the point where the lines cross, and read the value that the question asks for.",
  calculator: [
    {
      line: "x+y=39",
      why: "Let \\(x\\) be the number of {1:small boxes} and \\(y\\) the number of {2:large boxes}. The shop filled {3:39 boxes} in all.",
      view: { left: -8, right: 66, bottom: -8, top: 46 },
      tint: { small: 1, large: 2, boxes: 3 },
    },
    {
      line: "8x+20y=480",
      why: "Each {1:small box holds 8} calendars and each {2:large box holds 20}. The boxes hold {3:480 calendars} in all.",
      tint: { small: 1, large: 2, total: 3 },
    },
    {
      point: [25, 14],
      first: true,
      why: "Tap the point where the lines cross, \\((25, 14)\\). The question asks for the number of {2:large boxes}, which is \\(y\\), so the answer is 14.",
      tint: { ask: 2 },
    },
  ],
};
