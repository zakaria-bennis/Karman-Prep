// The made-up questions and every word their explanations say. A stop is one thing said in the panel and
// the piece of the question it lights: stop 0 is why their choice is wrong, the rest solve it.
import type { WalkLine } from "@/components/learn/quiz-shell/explain/CalculatorWalk";
import type { LayoutSample } from "../explanation-layouts/sample";
import cello from "../explanation-layouts/skills/rw-transitions-contrast.json";
import ferry from "../explanation-layouts/skills/rw-main-idea.json";
import octopus from "../explanation-layouts/skills/rw-advanced-vocabulary.json";
import triangle from "../explanation-layouts/skills/m-right-triangles.json";
import words from "../explanation-layouts/skills/rw-reading-graphs.json";

export const SAMPLES = [
  "grammar",
  "transition",
  "graph",
  "vocabulary",
  "reading",
  "geometry",
  "algebra",
] as const;
export type Sample = (typeof SAMPLES)[number];

/** A piece of the passage. `id` lets a stop light it or gray it out; the blank has no text. */
export type Piece = { id?: string; t: string } | { blank: true };

/** A bar of the graph: its series and its place along the bottom. */
export type Bar = `${"s1" | "s2"}:${number}`;

export type Stop = {
  say: string;
  /** A line of work; `say` is then the reason beside it. */
  math?: string;
  lit?: string[];
  gray?: string[];
  /** Lit as right even while the rest shows what is wrong. */
  good?: string[];
  /** A word over a piece, or over the `blank`, that says what it is: "singular". */
  labels?: Record<string, string>;
  /** What stands in the blank now. `own` is the student's own word, before a choice goes in. */
  fill?: string;
  own?: boolean;
  bars?: Bar[];
  /** Rows of the table, from 0. */
  rows?: number[];
  /** The figure as it stands at this stop. */
  figure?: number;
  /** What the step does, in a few words, before it is explained: "Rule out continuing". */
  lead?: string;
  /** The choices ruled out so far, by letter. */
  out?: string[];
  /** The class each choice belongs to, at the end of its row; here a choice can get its subclass. */
  classes?: Record<string, string>;
};

export type Lesson = {
  /** The one that "Try one like it" opens (only the grammar sample has one so far). */
  twin?: Lesson;
  name: string;
  sample: LayoutSample;
  /** The passage a paragraph at a time. */
  passage?: Piece[][];
  /** The class each choice belongs to (transitions), until a step says more. */
  classes?: Record<string, string>;
  /** Why each wrong choice is wrong, by its letter; `at` is what it lights. */
  wrong: Record<string, { say: string; at?: Omit<Stop, "say"> }>;
  stops: Stop[];
  next: string;
  /** Words that can be tapped for their meaning, in the choices and the passage. */
  meanings?: Record<string, string>;
  calculator?: WalkLine[];
};

const bare = (s: unknown, more?: Partial<LayoutSample>): LayoutSample => ({
  ...(s as LayoutSample),
  plain: "Explained on the question.",
  parts: undefined,
  ...more,
});

/** The question "Try one like it" opens from the grammar sample: the same idea, a new sentence. */
const LANTERNS: Lesson = {
  name: "Grammar",
  sample: bare({
    title: "Subject and verb",
    subject: "reading",
    skill: "rw-subject-verb-agreement",
    text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
    extra: {
      passage:
        "Every November, a string of paper lanterns made by the town's third graders ______ along the river. By nine o'clock, most of the town has walked past to see it.",
    },
    choices: ["glow", "are glowing", "glows", "have glowed"],
    correct: "C",
    picked: "A",
  }),
  passage: [
    [
      { t: "Every November, " },
      { id: "who", t: "a string" },
      { t: " " },
      { id: "between", t: "of paper lanterns made by the town's third graders" },
      { t: " " },
      { blank: true },
      { t: " " },
      { id: "end", t: "along the river" },
      { t: ". By nine o'clock, most of the town has walked past to see it." },
    ],
  ],
  wrong: {
    A: {
      say: "“Glow” is a plural verb, but the subject of this sentence, “string,” is singular. The plural nouns “lanterns” and “third graders” come between the subject and the blank, which makes “glow” sound correct, but both nouns are inside phrases that describe the string.",
      at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "glow" },
    },
    B: {
      say: "“Are glowing” is a plural verb, but the subject of this sentence, “string,” is singular. “Are glowing” would agree with “lanterns,” but “lanterns” is inside the phrase that describes the string.",
      at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "are glowing" },
    },
    D: {
      say: "“Have glowed” is a plural verb, but the subject of this sentence, “string,” is singular. “Have glowed” would agree with “lanterns,” but “lanterns” is inside the phrase that describes the string.",
      at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "have glowed" },
    },
  },
  stops: [
    {
      say: "First, find the subject, the noun that the verb must agree with. The subject is “string,” which names one object, so the subject is singular.",
      lit: ["who"],
      labels: { who: "singular" },
    },
    {
      say: "The phrase “of paper lanterns” only tells what hangs on the string, and “third graders” only tells who made the lanterns. A noun inside a describing phrase cannot be the subject.",
      lit: ["who"],
      gray: ["between"],
      labels: { who: "singular" },
    },
    {
      say: "Without the describing phrases, the sentence reads “A string glows along the river.” A singular subject needs a singular verb, so “glows” is correct.",
      lit: ["who"],
      gray: ["between"],
      fill: "glows",
      labels: { who: "singular", blank: "singular" },
    },
  ],
  next: "In a phrase such as “a string of lanterns” or “a box of tools,” the subject is the noun before “of,” not the noun after “of.”",
};

/** The question it opens from the transition sample: here the two left over are both continuing. */
const CACTUS: Lesson = {
  name: "Transition",
  sample: bare({
    title: "Desert roots",
    subject: "reading",
    skill: "rw-transitions-adding-on",
    text: "Which choice completes the text with the most logical transition?",
    extra: {
      passage:
        "Many desert plants have roots that catch rainwater before the water sinks out of reach. ______ the saguaro cactus of the Sonoran Desert spreads most of its roots only a few inches below the surface.",
    },
    choices: ["However,", "For example,", "As a result,", "Likewise,"],
    correct: "B",
    picked: "D",
  }),
  classes: { A: "contrasting", B: "continuing", C: "cause and effect", D: "continuing" },
  passage: [
    [
      { id: "many", t: "Many desert plants" },
      { t: " have roots that " },
      { id: "catch", t: "catch rainwater before the water sinks out of reach" },
      { t: ". " },
      { blank: true },
      { t: " " },
      { id: "one", t: "the saguaro cactus of the Sonoran Desert" },
      { t: " spreads most of its roots " },
      { id: "near", t: "only a few inches below the surface" },
      { t: "." },
    ],
  ],
  wrong: {
    A: {
      say: "“However” is a contrasting transition, so the second sentence would have to go against the first. Rain wets the top of the soil first, so roots “only a few inches below the surface” can catch rainwater early. The second sentence supports the first.",
      at: { lit: ["catch", "near"], fill: "However," },
    },
    C: {
      say: "“As a result” is a cause-and-effect transition, so the first sentence would have to cause the second. The roots of other desert plants do not make the saguaro cactus grow shallow roots.",
      at: { lit: ["many", "one", "near"], fill: "As a result," },
    },
    D: {
      say: "“Likewise” belongs to the right class, continuing, but to the wrong subclass. “Likewise” adds a separate, similar case, but the saguaro cactus is one of the “many desert plants” already mentioned.",
      at: {
        lit: ["many", "one"],
        fill: "Likewise,",
        classes: { D: "continuing: similarity" },
      },
    },
  },
  stops: [
    {
      lead: "Sort the choices by class",
      say: "“However” is contrasting, and “as a result” shows cause and effect. “For example” and “likewise” are both continuing.",
    },
    {
      lead: "Rule out contrasting",
      say: "A contrasting transition needs a second sentence that differs from the first sentence or goes against that sentence. Rain wets the top of the soil first, so roots “only a few inches below the surface” can “catch rainwater before the water sinks.” The second sentence supports the first, so “however” is out.",
      lit: ["catch", "near"],
      out: ["A"],
    },
    {
      lead: "Rule out cause and effect",
      say: "“As a result” needs the first sentence to cause the second. The roots of other desert plants do not make the saguaro cactus grow roots “only a few inches below the surface,” so “as a result” is out.",
      lit: ["many", "one", "near"],
      out: ["A", "C"],
    },
    {
      lead: "Choose between the two continuing transitions",
      say: "“Likewise” adds a separate, similar case, while “for example” narrows the scope from a general statement to one case. The passage narrows from “many desert plants” to one of those plants, the saguaro cactus, so “for example” is correct.",
      lit: ["many", "one"],
      fill: "For example,",
      out: ["A", "C", "D"],
      classes: { B: "continuing: scope narrowing", D: "continuing: similarity" },
    },
  ],
  next: "When “for example” and “likewise” are both left, check whether the second sentence narrows the scope of the first sentence or adds a separate, similar case.",
  meanings: {
    "However,": "Used to introduce an idea that goes against the one before.",
    "For example,": "Used to introduce one case of a general statement.",
    "As a result,": "Because of what was just said.",
    "Likewise,": "In a similar way.",
  },
};

export const LESSONS: Record<Sample, Lesson> = {
  grammar: {
    twin: LANTERNS,
    name: "Grammar",
    sample: bare({
      title: "Subject and verb",
      subject: "reading",
      skill: "rw-subject-verb-agreement",
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      extra: { passage: "The collection of antique maps ______ visitors." },
      choices: ["attracts", "attract", "have attracted", "are attracting"],
      correct: "A",
      picked: "B",
    }),
    passage: [
      [
        { id: "who", t: "The collection" },
        { t: " " },
        { id: "between", t: "of antique maps in the library's two basement rooms" },
        { t: " " },
        { blank: true },
        { t: " " },
        { id: "end", t: "visitors" },
        {
          t: " from across the state. Many of them come to see a chart of the coast drawn in 1714.",
        },
      ],
    ],
    wrong: {
      B: {
        say: "“Attract” is a plural verb, but the subject of this sentence, “collection,” is singular. The plural noun “rooms” sits right before the blank, which makes “attract” sound correct, but “rooms” is inside a phrase that describes the collection.",
        at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "attract" },
      },
      C: {
        say: "“Have attracted” is a plural verb, but the subject of this sentence, “collection,” is singular. “Have attracted” would agree with “maps” or “rooms,” but both nouns are inside phrases that describe the collection.",
        at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "have attracted" },
      },
      D: {
        say: "“Are attracting” is a plural verb, but the subject of this sentence, “collection,” is singular. “Are attracting” would agree with “maps” or “rooms,” but both nouns are inside phrases that describe the collection.",
        at: { good: ["who"], labels: { who: "singular", blank: "plural" }, fill: "are attracting" },
      },
    },
    stops: [
      {
        say: "First, find the subject, the noun that the verb must agree with. The subject is “collection.” A collection can hold many maps, but the word names one group, so the subject is singular.",
        lit: ["who"],
        labels: { who: "singular" },
      },
      {
        say: "The words “of antique maps in the library's two basement rooms” are prepositional phrases that describe the collection. A noun inside a prepositional phrase cannot be the subject.",
        lit: ["who"],
        gray: ["between"],
        labels: { who: "singular" },
      },
      {
        say: "Without the prepositional phrases, the sentence reads “The collection attracts visitors.” A singular subject needs a singular verb, so “attracts” is correct.",
        lit: ["who"],
        gray: ["between"],
        fill: "attracts",
        labels: { who: "singular", blank: "singular" },
      },
    ],
    next: "When the choices are different forms of the same verb, find the subject first and ignore every noun between the subject and the blank.",
  },

  transition: {
    twin: CACTUS,
    name: "Transition",
    sample: bare(cello),
    classes: {
      A: "cause and effect",
      B: "contrasting",
      C: "continuing",
      D: "contrasting",
    },
    passage: [
      [
        {
          t: "When the cellist Odile Marchetti bought her instrument in 2009, a crack ran the length of its back. Two repair shops told her that it was ",
        },
        { id: "past", t: "past saving" },
        { t: ". " },
        { blank: true },
        { t: " she has played " },
        { id: "same", t: "that same cello" },
        { t: " in " },
        { id: "played", t: "more than four hundred concerts" },
        { t: " since then." },
      ],
    ],
    wrong: {
      A: {
        say: "“As a result” is a cause-and-effect transition, so the first idea would have to cause the second. Hearing that the cello was “past saving” gave Marchetti a reason to stop playing the cello, not a reason to play more than four hundred concerts.",
        at: { lit: ["past", "played"], fill: "As a result," },
      },
      C: {
        say: "“Likewise” is a continuing transition, so the two ideas would have to agree. The repair shops called the cello “past saving,” but more than four hundred concerts show that the cello still works, so the two ideas disagree.",
        at: { lit: ["past", "played"], fill: "Likewise," },
      },
      D: {
        say: "“By contrast” belongs to the right class, contrasting, but to the wrong subclass. “By contrast” compares two separate subjects or situations, but this passage follows one cello, “that same cello.” The concerts happened despite the repair shops' judgment, not in comparison with another cello.",
        at: {
          lit: ["past", "same", "played"],
          fill: "By contrast,",
          classes: { D: "contrasting: comparison" },
        },
      },
    },
    stops: [
      {
        lead: "Sort the choices by class",
        say: "“As a result” shows cause and effect, and “likewise” is continuing. “Even so” and “by contrast” are both contrasting.",
      },
      {
        lead: "Rule out continuing",
        say: "A continuing transition needs two ideas that agree. The repair shops said that the cello was “past saving,” but “more than four hundred concerts” show that the cello still works, so “likewise” is out.",
        lit: ["past", "played"],
        out: ["C"],
      },
      {
        lead: "Rule out cause and effect",
        say: "“As a result” needs the first idea to cause the second. Hearing that a cello is “past saving” is a reason to stop playing the cello, not a reason to play “more than four hundred concerts,” so “as a result” is out.",
        lit: ["past", "played"],
        out: ["A", "C"],
      },
      {
        lead: "Choose between the two contrasting transitions",
        say: "“By contrast” compares two separate subjects or situations, while “even so” means “despite what was just said.” The passage follows one cello, “that same cello,” instead of comparing two. Marchetti played “more than four hundred concerts” despite hearing that the cello was “past saving,” so “even so” is correct.",
        lit: ["past", "same", "played"],
        fill: "Even so,",
        out: ["A", "C", "D"],
        classes: { B: "contrasting: unexpected", D: "contrasting: comparison" },
      },
    ],
    next: "Use evidence from the passage to rule out a whole class of transitions at once. If two choices from the same class are left, look for the detail that fits only one subclass.",
    meanings: {
      "As a result,": "Because of what was just said.",
      "Even so,": "Despite what was just said.",
      "Likewise,": "In a similar way.",
      "past saving": "Too damaged to repair.",
      "By contrast,": "Used to show how one subject or situation differs from another.",
    },
  },

  graph: {
    name: "Graph",
    sample: bare(words),
    passage: [
      [
        {
          t: "The best way to study may depend on when the test is. Researcher Ilse Varga had one group of students study 40 new words by rereading them and another group study the same words by testing themselves. She then checked how many words each group could recall over the next two weeks. Varga concluded that ",
        },
        { id: "quick", t: "rereading gives a quicker gain" },
        { t: " but " },
        { id: "lasting", t: "self-testing gives a more lasting one" },
        { t: "." },
      ],
    ],
    wrong: {
      B: {
        say: "Choice B reads the Day 2 bars correctly, and those numbers support the claim about self-testing. Varga also concludes that rereading gives a quicker gain, but choice B never shows a day when the rereading group was ahead.",
        at: { lit: ["quick"], bars: ["s1:1", "s2:1"] },
      },
      C: {
        say: "Choice C switches the two groups. The rereading group was ahead on Day 0, 35 to 30, and the self-testing group was ahead on Day 14, 20 to 10, but choice C reverses both results.",
        at: { bars: ["s1:0", "s2:0", "s1:3", "s2:3"] },
      },
      D: {
        say: "Choice D is a true statement, because both groups recalled fewer words on Day 14 than on Day 0. Varga's conclusion compares the two groups, however, and choice D never says which group recalled more words.",
        at: { bars: ["s1:0", "s2:0", "s1:3", "s2:3"] },
      },
    },
    stops: [
      {
        say: "Varga's conclusion makes two claims, separated by the word “but.” The first claim requires an early day when the rereading group is ahead, and the second requires a later day when the self-testing group is ahead.",
        lit: ["quick", "lasting"],
      },
      {
        say: "Day 0 is just after studying. The rereading group recalled an average of 35 words and the self-testing group recalled 30, so rereading gave the quicker gain.",
        lit: ["quick"],
        bars: ["s1:0", "s2:0"],
      },
      {
        say: "Day 14 is the last day measured. The self-testing group still recalled an average of 20 words and the rereading group recalled only 10, so self-testing gave the more lasting gain.",
        lit: ["lasting"],
        bars: ["s1:3", "s2:3"],
      },
      {
        say: "Only choice A reports both comparisons, so only choice A supports both of Varga's claims.",
        lit: ["quick", "lasting"],
        bars: ["s1:0", "s2:0", "s1:3", "s2:3"],
      },
    ],
    next: "When a conclusion contains the word “but,” the data must support the claim before “but” and the claim after “but.”",
  },

  vocabulary: {
    name: "Vocabulary",
    sample: bare(octopus),
    passage: [
      [
        { t: "A blue-ringed octopus has a body " },
        { id: "small", t: "about the size of a golf ball" },
        { t: ", and while it rests, its skin is " },
        { id: "dull", t: "a dull yellowish brown" },
        { t: ". " },
        { id: "swimmer", t: "A swimmer who came upon one in a tide pool would probably think it" },
        { t: " " },
        { blank: true },
        { t: ". Its bite, " },
        { id: "however", t: "however" },
        { t: ", carries enough venom " },
        { id: "kill", t: "to kill an adult human" },
        { t: "." },
      ],
    ],
    wrong: {
      B: {
        say: "“Hazardous” means dangerous, and the octopus is dangerous. The blank, however, describes the swimmer's first impression, and the word “however” shows that the deadly bite contradicts that impression. The swimmer must therefore think that the octopus is safe.",
        at: { lit: ["swimmer", "however"], fill: "hazardous" },
      },
      C: {
        say: "“Conspicuous” means easy to notice, but a small, dull brown octopus does not stand out. The word “however” also requires an impression that the deadly bite contradicts, and being easy to notice does not conflict with being deadly.",
        at: { lit: ["small", "dull", "however"], fill: "conspicuous" },
      },
      D: {
        say: "“Valuable” means worth a large amount of money, or very useful. The passage never discusses the worth of the octopus and instead contrasts the animal's plain appearance with a deadly bite.",
        at: { lit: ["dull", "kill"], fill: "valuable" },
      },
    },
    stops: [
      {
        say: "Start with the word “however” in the last sentence, which signals a contrast. The last sentence says that the bite can kill an adult human, so the swimmer must have had the opposite impression, that the octopus was safe.",
        lit: ["however", "kill"],
      },
      {
        say: "Before reading the choices, fill the blank with a simple word that means “safe,” such as “harmless.” The small body and dull skin explain why a swimmer would see no danger.",
        lit: ["small", "dull", "swimmer"],
        fill: "harmless",
        own: true,
      },
      {
        say: "“Innocuous” means harmless, which matches the predicted word. None of the other three choices means “safe” or “harmless.”",
        lit: ["swimmer"],
        fill: "innocuous",
      },
    ],
    next: "When the sentence after a blank contains “however,” identify the idea that the sentence contradicts, put that idea in your own words, and then find the matching choice.",
    meanings: {
      innocuous: "Harmless. Not likely to hurt or upset anyone.",
      hazardous: "Dangerous.",
      conspicuous: "Easy to notice.",
      valuable: "Worth a large amount of money, or very useful.",
      venom: "Poison that an animal injects through a bite or a sting.",
    },
  },

  reading: {
    name: "Main idea",
    sample: bare(ferry),
    passage: [
      [{ t: "The following text is from Lena Adwick's 2011 novel The Morning Ferry." }],
      [
        { t: "Before the ferry sailed, Captain Osei walked the deck twice. " },
        { id: "knot", t: "She tugged at each knot" },
        { t: ", " },
        { id: "tied", t: "though her crew had tied them" },
        { t: "; " },
        { id: "vests", t: "she counted the life vests" },
        { t: ", " },
        { id: "painted", t: "though the number was painted on the locker" },
        { t: "; and " },
        { id: "harbor", t: "she called the harbor for a forecast" },
        { t: " that " },
        { id: "same", t: "had not changed since breakfast" },
        { t: ". When a passenger asked whether something was wrong, " },
        { id: "laughed", t: "she laughed" },
        { t: ". " },
        { id: "nothing", t: "“Nothing is wrong,” she said. “That is what I'm checking.”" },
      ],
    ],
    wrong: {
      A: {
        say: "The captain tugs at the knots, but the passage never says that she doubts her crew. She also counts the life vests and calls the harbor, and neither check has anything to do with tying ropes.",
        at: { lit: ["knot"] },
      },
      B: {
        say: "The captain calls for a forecast, but the passage never says that she expects bad weather, and she laughs when a passenger asks whether something is wrong. Choice B also leaves out the knots and the life vests.",
        at: { lit: ["harbor", "laughed"] },
      },
      D: {
        say: "Choice D is half right, because the captain does inspect the ferry carefully. The passage never mentions a problem, however, so nothing suggests that the captain is hiding one when she says, “Nothing is wrong.”",
        at: { lit: ["nothing"] },
      },
    },
    stops: [
      {
        say: "Start by listing the captain's three checks: she tugs at each knot, counts the life vests, and calls the harbor for a forecast.",
        lit: ["knot", "vests", "harbor"],
      },
      {
        say: "Next, read the detail that follows each check. The crew had already tied the knots, the number of life vests was painted on the locker, and the forecast had not changed since breakfast, so none of the three checks seemed necessary.",
        lit: ["tied", "painted", "same"],
      },
      {
        say: "The captain then tells the passenger, “Nothing is wrong,” and adds, “That is what I'm checking.” Choice C states the same idea: the captain makes sure that all is well even when nothing seems wrong.",
        lit: ["nothing"],
      },
    ],
    next: "A main idea has to fit the whole passage, so reject any choice that fits only one detail.",
  },

  geometry: {
    name: "Geometry",
    sample: bare(triangle),
    wrong: {
      A: {
        say: "Choice A treats 9 as the length of a full side, because \\(3 \\cdot 9 = 27\\). The height is 9 inches, and each side is longer than the height because each side is the hypotenuse of a right triangle that has the height as a leg.",
        at: { figure: 1 },
      },
      C: {
        say: "The height splits the board into two 30‑60‑90 triangles. Choice C treats 9 as the short leg, because \\(3 \\cdot 2 \\cdot 9 = 54\\), but the height is opposite the \\(60^\\circ\\) angle, so 9 is the long leg.",
        at: { figure: 1 },
      },
      D: {
        say: "The height is the long leg of a 30‑60‑90 triangle, so the short leg is \\(9 \\div \\sqrt{3}\\), but choice D multiplies by \\(\\sqrt{3}\\). Multiplying gives a short leg of about 15.6 inches, which is longer than the 9-inch long leg.",
        at: { figure: 0 },
      },
    },
    stops: [
      {
        math: "60^\\circ \\div 2 = 30^\\circ",
        say: "Each angle of an equilateral triangle is \\(60^\\circ\\). The height meets the base at \\(90^\\circ\\) and cuts the top angle in half, which forms two identical 30‑60‑90 triangles.",
        figure: 1,
      },
      {
        math: "\\dfrac{9}{\\sqrt{3}} = \\dfrac{9\\sqrt{3}}{3} = 3\\sqrt{3}",
        say: "The height is opposite the \\(60^\\circ\\) angle, so 9 is \\(\\sqrt{3}\\) times the short leg. Divide 9 by \\(\\sqrt{3}\\) to find the short leg, then multiply the top and bottom by \\(\\sqrt{3}\\) to simplify.",
        figure: 2,
      },
      {
        math: "2 \\cdot 3\\sqrt{3} = 6\\sqrt{3}",
        say: "The short leg is half of the base, so double the short leg to find a full side.",
        figure: 3,
      },
      {
        math: "3 \\cdot 6\\sqrt{3} = 18\\sqrt{3}",
        say: "An equilateral triangle has three equal sides, so multiply one side by 3 to find the perimeter.",
        figure: 4,
      },
    ],
    next: "In a 30‑60‑90 triangle, the long leg is opposite the \\(60^\\circ\\) angle. Divide the long leg by \\(\\sqrt{3}\\) to find the short leg, or multiply the short leg by \\(\\sqrt{3}\\) to find the long leg.",
  },

  algebra: {
    name: "Regression",
    sample: bare({
      title: "Quadratic from a table",
      subject: "math",
      skill: "m-graphs-of-quadratics",
      text: "The table shows three values of \\(x\\) and their corresponding values of \\(f(x)\\) for the quadratic function \\(f\\). What is the value of \\(f(0)\\)?",
      extra: {
        figure_kind: "table",
        figure_table_data: {
          header_row: ["\\(x\\)", "\\(f(x)\\)"],
          rows: [
            ["1", "6"],
            ["2", "9"],
            ["4", "27"],
          ],
        },
      },
      choices: ["\\(-3\\)", "\\(2\\)", "\\(6\\)", "\\(7\\)"],
      correct: "D",
      picked: "B",
    }),
    wrong: {
      A: {
        say: "The three rows of the table give \\(f(x)=2x^2-3x+7\\), and choice A is the coefficient of \\(x\\). Substituting 0 for \\(x\\) turns both \\(x\\) terms into 0, so \\(f(0)\\) equals the constant term, 7.",
      },
      B: {
        say: "The three rows of the table give \\(f(x)=2x^2-3x+7\\), and choice B is the coefficient of \\(x^2\\). Substituting 0 for \\(x\\) turns both \\(x\\) terms into 0, so \\(f(0)\\) equals the constant term, 7.",
      },
      C: {
        say: "Choice C is \\(f(1)\\), the value in the first row of the table. The table has no row where \\(x\\) is 0, so \\(f(0)\\) has to come from the equation of the function.",
        at: { rows: [0] },
      },
    },
    stops: [
      {
        math: "a+b+c=6",
        say: "Every quadratic function can be written as \\(f(x)=ax^2+bx+c\\). Because \\(f(0)=c\\), the goal is to find \\(c\\). Substitute the first row, \\(x=1\\) and \\(f(x)=6\\).",
        rows: [0],
      },
      {
        math: "\\begin{aligned}4a+2b+c&=9\\\\16a+4b+c&=27\\end{aligned}",
        say: "Substitute the second and third rows into the same equation.",
        rows: [1, 2],
      },
      {
        math: "\\begin{aligned}3a+b&=3\\\\6a+b&=9\\end{aligned}",
        say: "Subtract each equation from the next to eliminate \\(c\\). Divide the second result, \\(12a+2b=18\\), by 2.",
      },
      {
        math: "\\begin{aligned}3a&=6,\\; a=2\\\\b&=-3\\end{aligned}",
        say: "Subtract the first of these equations from the second to eliminate \\(b\\) and find \\(a\\). Then substitute \\(a=2\\) into \\(3a+b=3\\) to find \\(b\\).",
      },
      {
        math: "\\begin{aligned}2-3+c&=6\\\\c&=7\\end{aligned}",
        say: "Substitute \\(a\\) and \\(b\\) into the first equation, \\(a+b+c=6\\), to find \\(c\\), which is \\(f(0)\\).",
      },
    ],
    next: "When a table gives at least three points of a quadratic function, use the calculator's regression menu to graph the function, and then read the answer from the curve.",
    calculator: [
      {
        table: [
          { name: "x_1", values: ["1", "2", "4"] },
          { name: "y_1", values: ["6", "9", "27"] },
        ],
        why: "Enter the three rows of the table.",
        view: { left: -4, right: 8, bottom: -8, top: 34 },
      },
      {
        fit: "Quadratic Regression",
        why: "The question says that \\(f\\) is quadratic, so choose Quadratic Regression from the menu.",
      },
      {
        point: [0, 7],
        why: "\\(f(0)\\) is the \\(y\\)-intercept, the point where the curve crosses the vertical axis. Tap that point to read \\((0, 7)\\), so \\(f(0) = 7\\).",
        view: { left: -3, right: 5, bottom: -4, top: 18 },
      },
    ],
  },
};
