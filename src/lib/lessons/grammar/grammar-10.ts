// Grammar 10: Matching parts.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g10-list",
    title: "Every item of a list in the same form",
    steps: [
      {
        do: "tap",
        say: "The items of a list have to **match**.",
        ask: "Tap the one that does not.",
        text: "She likes hiking, swimming, and {to read}.",
        then: "fix",
        fix: "reading",
        no: "Say each item right after she likes. Which one has another shape?",
        why: "Hiking, swimming, reading. All three end in -ing.",
      },
      {
        do: "fill",
        say: "Look at the items **before** the gap.",
        text: "The job is to answer phones, greet visitors, and [] packages.",
        tiles: ["sorting", "sort", "sorts"],
        right: 1,
        no: [
          "Answer, greet, sorting? It does not match.",
          null,
          "Answer, greet, sorts? It does not match.",
        ],
        why: "Answer, greet, sort. The same shape three times.",
      },
    ],
  },
  {
    id: "g10-pair",
    title: "The same with two items, and with pairs like not only, but also",
    steps: [
      {
        do: "fill",
        say: "Two items joined by **and** match as well.",
        text: "The robot can climb stairs and [] doors.",
        tiles: ["opening", "opens", "open"],
        right: 2,
        no: [
          "The robot can climb and can opening? No.",
          "The robot can climb and can opens? No.",
          null,
        ],
        why: "It can climb, and it can open.",
      },
      {
        do: "fill",
        say: "Words that work in pairs want **the same shape** after each.",
        text: "The new law not only cut taxes but also [] schools.",
        tiles: ["funding", "funded", "it funded"],
        right: 1,
        no: [
          "Not only cut, but also funding? They do not match.",
          null,
          "Not only cut, but also it funded? The second has a subject, and the first does not.",
        ],
        why: "Not only cut, but also funded.",
      },
      {
        do: "fill",
        say: "What follows **both** also follows **and**.",
        text: "She is known both for her songs and [] her paintings.",
        tiles: ["for", "in", "with"],
        right: 0,
        no: [
          null,
          "Both for, and in? They do not match.",
          "Both for, and with? They do not match.",
        ],
        why: "Both for her songs and for her paintings.",
      },
    ],
  },
  {
    id: "g10-beside",
    title: "An opening description sits beside what it describes",
    steps: [
      {
        do: "tap",
        say: "Opening words describe **whatever comes right after the comma**.",
        ask: "So who does this sentence say was running? Tap it.",
        text: "Running for the bus, / {my hat} / fell in a puddle.",
        no: "Look right after the comma.",
        why: "It says my hat was running. That is not what anyone meant.",
      },
      {
        do: "choose",
        say: "Put the real runner right after the comma.",
        text: "Running for the bus, ______",
        options: [
          "my hat fell in a puddle.",
          "a puddle ruined my hat.",
          "I dropped my hat in a puddle.",
        ],
        right: 2,
        no: ["Now the hat is running.", "Now the puddle is running.", null],
        why: "I was running, and I come right after the comma.",
      },
      {
        do: "choose",
        say: "It was **the road signs** that were covered in snow.",
        ask: "Which ending says that?",
        text: "Covered in snow, ______",
        options: [
          "the driver could not read the road signs.",
          "the road signs were impossible to read.",
          "it was impossible to read the road signs.",
        ],
        right: 1,
        no: [
          "Now the driver is covered in snow.",
          null,
          "The word it does not name anything, so the sentence never says what is covered in snow.",
        ],
        why: "The road signs come right after the comma, so the snow is on them.",
      },
      {
        do: "choose",
        say: "An opening can also be a **name for someone**: a gifted painter, a doctor from Ohio.",
        text: "A gifted painter, ______",
        ask: "Which ending puts the painter right after the comma?",
        options: [
          "Lina's first show sold out in a day.",
          "Lina sold out her first show in a day.",
          "the first show by Lina sold out in a day.",
        ],
        right: 1,
        no: [
          "Now the show is the painter. After the comma comes Lina's show, not Lina.",
          null,
          "Now the show is the painter.",
        ],
        why: "Lina is the gifted painter, and Lina comes right after the comma.",
      },
    ],
  },
  {
    id: "g10-compare",
    title: "Compare a thing with the same kind of thing",
    steps: [
      {
        do: "tap",
        say: "This sentence compares streets with **a whole city**.",
        ask: "Tap what has to change.",
        text: "The streets of Rome are narrower than {Chicago}.",
        then: "fix",
        fix: "those of Chicago",
        no: "The streets are compared with something after than. Tap that.",
        why: "Streets with streets. Those of Chicago means the streets of Chicago.",
      },
      {
        do: "fill",
        say: "Drawings with **drawings**, not with a person.",
        text: "Jade's drawings are more detailed than []",
        tiles: ["Omar.", "Omar's.", "Omar is."],
        right: 1,
        no: [
          "Drawings are not more detailed than a person.",
          null,
          "Drawings are not more detailed than a person.",
        ],
        why: "Omar's means Omar's drawings.",
      },
    ],
  },
];

export default parts;
