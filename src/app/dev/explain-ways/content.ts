// The made-up questions and every word their explanations say. A stop is one thing said in the panel and
// the piece of the question it lights: stop 0 is why their choice is wrong, the rest solve it.
import type { CalculatorStop } from "@/lib/explanations/view";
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
  /** What stands in the blank now. `own` is the student's own word, before a choice goes in. */
  fill?: string;
  own?: boolean;
  bars?: Bar[];
  /** Rows of the table, from 0. */
  rows?: number[];
  /** The figure as it stands at this stop. */
  figure?: number;
  /** How the second sentence follows from the first. */
  link?: { turn: boolean; says: string };
};

export type Lesson = {
  /** The one that "Try one like it" opens (only the grammar sample has one so far). */
  twin?: Lesson;
  name: string;
  sample: LayoutSample;
  /** The passage a paragraph at a time; with `linked`, the last two are joined by an arrow. */
  passage?: Piece[][];
  linked?: boolean;
  /** Why each wrong choice is wrong, by its letter; `at` is what it lights. */
  wrong: Record<string, { say: string; at?: Omit<Stop, "say"> }>;
  stops: Stop[];
  next: string;
  /** Words that can be tapped for their meaning, in the choices and the passage. */
  meanings?: Record<string, string>;
  calculator?: (CalculatorStop & { fit?: string })[];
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
      { id: "between", t: "of paper lanterns made by the town's third " },
      { id: "near", t: "graders" },
      { t: " " },
      { blank: true },
      { t: " " },
      { id: "end", t: "along the river" },
      { t: ". By nine o'clock, most of the town has walked past to see it." },
    ],
  ],
  wrong: {
    A: {
      say: "“Glow” sounds right because the sentence talks about lanterns and graders, and there are many of both. But the subject is the string that holds the lanterns, and there's only one string.",
      at: { lit: ["near"], fill: "glow" },
    },
    B: {
      say: "“Are glowing” goes with more than one thing, so it matches the lanterns. The subject is the string that holds them, and there's only one string.",
      at: { lit: ["near"], fill: "are glowing" },
    },
    D: {
      say: "“Have glowed” goes with more than one thing, so it matches the lanterns. The subject is the string that holds them, and one string has glowed.",
      at: { lit: ["near"], fill: "have glowed" },
    },
  },
  stops: [
    {
      say: "Ask what the sentence is about. It starts with “a string,” so that's your subject, and it's only one thing.",
      lit: ["who"],
    },
    {
      say: "The words after it tell you what's on the string and who made it. You don't need them to pick the verb, so skip over them.",
      lit: ["who"],
      gray: ["between", "near"],
    },
    {
      say: "Now read what's left: “A string glows along the river.” One string glows, so the verb needs an s at the end.",
      lit: ["who", "end"],
      gray: ["between", "near"],
      fill: "glows",
    },
  ],
  next: "Watch for the word “of.” The subject usually comes before it.",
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
        { id: "between", t: "of antique maps in the library's two basement " },
        { id: "rooms", t: "rooms" },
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
        say: "“Attract” sounds right because “rooms” sits just before the blank, and rooms would attract. But the rooms aren't what brings the visitors in. The collection does that, and there's only one of it.",
        at: { lit: ["rooms"], fill: "attract" },
      },
      C: {
        say: "“Have attracted” goes with more than one thing, so it matches “rooms.” The sentence is about the collection, and one collection has attracted visitors.",
        at: { lit: ["rooms"], fill: "have attracted" },
      },
      D: {
        say: "“Are attracting” goes with more than one thing, so it matches “rooms.” The sentence is about the collection, and there's only one of it.",
        at: { lit: ["rooms"], fill: "are attracting" },
      },
    },
    stops: [
      {
        say: "Start by asking what attracts the visitors. It's the collection, so that's your subject, and it's only one thing.",
        lit: ["who"],
      },
      {
        say: "The words after it tell you what kind of collection it is and where it's kept. You don't need them to pick the verb, so skip over them.",
        lit: ["who"],
        gray: ["between", "rooms"],
      },
      {
        say: "Now read what's left: “The collection attracts visitors.” One collection attracts, so the verb needs an s at the end.",
        lit: ["who", "end"],
        gray: ["between", "rooms"],
        fill: "attracts",
      },
    ],
    next: "When the choices are the same verb in different forms, cover the words between the subject and the blank.",
  },

  transition: {
    name: "Transition",
    sample: bare(cello),
    linked: true,
    passage: [
      [
        {
          t: "When the cellist Odile Marchetti bought her instrument in 2009, a crack ran the length of its back. ",
        },
        { id: "past", t: "Two repair shops told her that it was past saving." },
      ],
      [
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
        say: "“As a result” means the first thing caused the second. Being told that her cello was past saving didn't cause her to play it in four hundred concerts.",
        at: { lit: ["past"], fill: "As a result," },
      },
      C: {
        say: "“Likewise” means the two sentences say something similar. One says the cello is finished and the other shows it still working, so they don't match.",
        at: { lit: ["past", "played"], fill: "Likewise," },
      },
      D: {
        say: "“By contrast” compares two different things, like one cello that broke and another one that lasted. This passage only has one cello, and the words “that same cello” tell you so.",
        at: { lit: ["same"], fill: "By contrast," },
      },
    },
    stops: [
      {
        say: "Read the sentence before the blank and guess what comes next. Two repair shops said the cello was past saving, so you'd expect her to stop playing it.",
        lit: ["past"],
        link: { turn: false, says: "You'd expect her to stop playing it" },
      },
      {
        say: "Now read the sentence after it. She played that cello in more than four hundred concerts, which is the opposite of what you expected.",
        lit: ["played"],
        link: { turn: true, says: "She kept playing it anyway" },
      },
      {
        say: "So the blank needs a phrase that means “it happened anyway.” “Even so” means exactly that.",
        lit: ["past", "played"],
        fill: "Even so,",
        link: { turn: true, says: "Even so = it happened anyway" },
      },
    ],
    next: "Before you look at the choices, guess what the next sentence will say, and then see whether it does.",
    meanings: {
      "As a result,": "Because of that.",
      "Even so,": "It happened anyway, in spite of what came before.",
      "Likewise,": "In the same way.",
      "By contrast,": "In a different way from the other one.",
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
        say: "Your numbers are right, and Day 2 does show self-testing ahead. But Varga also says that rereading gives a quicker gain, and nothing in this choice shows rereading ahead.",
        at: { lit: ["quick"], bars: ["s1:1", "s2:1"] },
      },
      C: {
        say: "This choice switches the two groups. The 35 on Day 0 belongs to rereading, so it says the opposite of what the graph shows.",
        at: { bars: ["s1:0", "s2:0"] },
      },
      D: {
        say: "This is true, but it says the same thing about both groups. Varga is comparing them, so you need to see which group is ahead.",
        at: { bars: ["s1:0", "s2:0", "s1:3", "s2:3"] },
      },
    },
    stops: [
      {
        say: "Varga's conclusion has two halves, and the word “but” splits them. You need a day when rereading is ahead and a later day when self-testing is.",
        lit: ["quick", "lasting"],
      },
      {
        say: "On Day 0, rereading is ahead by 35 words to 30, so that's the quicker gain.",
        lit: ["quick"],
        bars: ["s1:0", "s2:0"],
      },
      {
        say: "By Day 14, self-testing is ahead by 20 words to 10, so that's the more lasting one.",
        lit: ["lasting"],
        bars: ["s1:3", "s2:3"],
      },
      {
        say: "The answer has to give you both of those days, because either one alone only proves half of what she said.",
        lit: ["quick", "lasting"],
        bars: ["s1:0", "s2:0", "s1:3", "s2:3"],
      },
    ],
    next: "When a conclusion has a “but” in it, look for data that proves the part before it and the part after it.",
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
        say: "“Hazardous” means dangerous, and that is true of this octopus. But the blank is what the swimmer thinks before finding out about the bite. If they already expected danger, the bite wouldn't be a surprise.",
        at: { lit: ["swimmer"], fill: "hazardous" },
      },
      C: {
        say: "“Conspicuous” means easy to notice, but this octopus is tiny and a dull brown, so it would be easy to miss. Being easy to notice also wouldn't make its deadly bite a surprise.",
        at: { lit: ["small", "dull"], fill: "conspicuous" },
      },
      D: {
        say: "“Valuable” means worth a lot, and nothing in this passage is about what the octopus is worth. It's about how safe the octopus looks and how dangerous it is.",
        at: { lit: ["small", "kill"], fill: "valuable" },
      },
    },
    stops: [
      {
        say: "Read past the blank first. The word “however” tells you a surprise is coming, and the surprise is a bite that can kill a person.",
        lit: ["however", "kill"],
      },
      {
        say: "A deadly bite is only surprising if the octopus looked safe. So put your own word in the blank, something like “harmless.”",
        lit: ["swimmer"],
        fill: "harmless",
        own: true,
      },
      {
        say: "“Innocuous” means harmless. Even if you didn't know that word, you could get there, because none of the other three means anything close to it.",
        lit: ["swimmer"],
        fill: "innocuous",
      },
    ],
    next: "When “however” comes after a blank, find the surprise first and then work backward.",
    meanings: {
      innocuous: "Harmless. Not likely to hurt or upset anyone.",
      hazardous: "Dangerous.",
      conspicuous: "Easy to notice.",
      valuable: "Worth a lot, or very useful.",
      venom: "Poison that an animal gives with a bite or a sting.",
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
        { t: ". When a passenger asked whether something was wrong, she laughed. " },
        { id: "nothing", t: "“Nothing is wrong,” she said. “That is what I'm checking.”" },
      ],
    ],
    wrong: {
      A: {
        say: "This choice only explains why the captain tugs at the knots. She also counts the life vests and calls for a forecast, so the main idea has to cover more than whether her crew can tie the ropes.",
        at: { lit: ["knot"] },
      },
      B: {
        say: "She does call for a forecast, but it hadn't changed since breakfast. She also laughs when a passenger asks whether something is wrong, so nothing shows that she's afraid of the weather.",
        at: { lit: ["harbor", "same"] },
      },
      D: {
        say: "She does inspect the ferry carefully, but the text never mentions a problem. When she tells the passenger that nothing is wrong, she's telling the truth.",
        at: { lit: ["nothing"] },
      },
    },
    stops: [
      {
        say: "Look at what the captain does and whether she needs to. She tugs at each knot, even though her crew had already tied them.",
        lit: ["knot", "tied"],
      },
      {
        say: "The same thing happens twice more. The number of life vests was already painted on the locker, and the forecast hadn't changed since breakfast.",
        lit: ["vests", "painted", "harbor", "same"],
      },
      {
        say: "Then she tells the passenger that nothing is wrong. She's making sure that everything is fine even though she has no reason to worry, which is what choice C says.",
        lit: ["nothing"],
      },
    ],
    next: "List what the person does, and look for the choice that explains the whole list.",
  },

  geometry: {
    name: "Geometry",
    sample: bare(triangle),
    wrong: {
      A: {
        say: "This treats 9 as the length of a full side. But 9 is the height, and the slanted sides are longer than the height.",
        at: { figure: 1 },
      },
      C: {
        say: "This treats 9 as the short side, the one across from \\(30^\\circ\\). The height is across from \\(60^\\circ\\), so it's the longer one.",
        at: { figure: 1 },
      },
      D: {
        say: "You multiplied 9 by \\(\\sqrt{3}\\) when you needed to divide. That makes the bottom of each half longer than the height, and it should be shorter.",
        at: { figure: 0 },
      },
    },
    stops: [
      {
        math: "30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ",
        say: "The height cuts the triangle into two equal halves, and each half is a 30‑60‑90 triangle.",
        figure: 1,
      },
      {
        math: "9 \\div \\sqrt{3} = 3\\sqrt{3}",
        say: "The 9 is across from \\(60^\\circ\\), so it's \\(\\sqrt{3}\\) times the short side. Divide to get the short side.",
        figure: 2,
      },
      {
        math: "2 \\cdot 3\\sqrt{3} = 6\\sqrt{3}",
        say: "The short side is only half of the bottom, so double it to get a full side.",
        figure: 3,
      },
      {
        math: "3 \\cdot 6\\sqrt{3} = 18\\sqrt{3}",
        say: "All three sides are the same length, so multiply by 3 to go all the way around.",
        figure: 4,
      },
    ],
    next: "Before you multiply or divide by \\(\\sqrt{3}\\), check which angle your number is across from.",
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
        say: "The function is \\(f(x)=2x^2-3x+7\\), and −3 is the number in front of \\(x\\). When \\(x\\) is 0, that part disappears, so \\(f(0)\\) is the number at the end.",
      },
      B: {
        say: "The function is \\(f(x)=2x^2-3x+7\\), and 2 is the number in front of \\(x^2\\). When \\(x\\) is 0, that part disappears, so \\(f(0)\\) is the number at the end.",
      },
      C: {
        say: "6 is \\(f(1)\\), from the first row of the table. The question asks for \\(f(0)\\), and there isn't a row for that.",
        at: { rows: [0] },
      },
    },
    stops: [
      {
        math: "a+b+c=6",
        say: "Put \\(x=1\\) into \\(ax^2+bx+c\\). The table says it equals 6.",
        rows: [0],
      },
      {
        math: "\\begin{aligned}4a+2b+c&=9\\\\16a+4b+c&=27\\end{aligned}",
        say: "Do the same with \\(x=2\\) and with \\(x=4\\).",
        rows: [1, 2],
      },
      {
        math: "\\begin{aligned}3a+b&=3\\\\6a+b&=9\\end{aligned}",
        say: "Subtract each equation from the next one so that \\(c\\) cancels, and halve the second.",
      },
      {
        math: "a=2,\\; b=-3",
        say: "Subtract again so that \\(b\\) cancels too.",
      },
      {
        math: "c=7",
        say: "Put 2 and −3 back into the first equation. \\(f(0)\\) is the same as \\(c\\).",
        rows: [0],
      },
    ],
    next: "If you have a table and you know what kind of function it is, let the calculator find the equation.",
    calculator: [
      {
        table: [
          { name: "x_1", values: ["1", "2", "4"] },
          { name: "y_1", values: ["6", "9", "27"] },
        ],
        why: "Type the table in, with one row for each pair of numbers.",
        view: { left: -4, right: 8, bottom: -8, top: 34 },
      },
      {
        fit: "Quadratic Regression",
        why: "The question says \\(f\\) is quadratic, so pick Quadratic from the regression menu.",
      },
      {
        fit: "",
        why: "The calculator gives you \\(c = 7\\). When \\(x\\) is 0 only \\(c\\) is left, so \\(f(0)\\) is 7.",
      },
    ],
  },
};
