// Grammar 6: Names, titles and commas you don't need.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g6-needed",
    title: "A name the sentence needs takes no commas",
    steps: [
      {
        do: "choose",
        say: "Take the name out. Do you still know **who**?",
        ask: "Which one is right?",
        options: [
          "The painter, Georgia O'Keeffe, lived in New Mexico.",
          "The painter Georgia O'Keeffe lived in New Mexico.",
        ],
        right: 1,
        no: [
          "Without the name, it says the painter lived in New Mexico. Which painter? You need the name.",
          null,
        ],
        why: "There are many painters. The sentence needs the name, so no commas.",
      },
      {
        do: "fill",
        say: "A job in front of a name works like this almost every time.",
        text: "The film director[] Ava DuVernay was born in California.",
        tiles: [",", ""],
        right: 1,
        no: ["The film director... which one? The name is needed, so no comma.", null],
        why: "The name tells you which director, so it stays attached.",
      },
    ],
  },
  {
    id: "g6-extra",
    title: "A name it can do without takes two commas",
    steps: [
      {
        do: "place",
        say: "Our town has only **one** mayor, so you already know who.",
        ask: "The name is extra. Drag in both commas.",
        mark: ",",
        text: "The mayor of our town^ Rosa Vega^ rides a bike to work.",
        no: "One comma goes just before the name, and one just after it.",
        why: "The mayor of our town rides a bike to work. It works without the name.",
      },
      {
        do: "sort",
        say: "Could it be many people, or **only one**?",
        ask: "Does the sentence need the name?",
        bins: ["Needs it", "Extra"],
        cards: [
          {
            text: "the poet Langston Hughes",
            bin: 0,
            no: "There are many poets. Without the name, you would not know which.",
          },
          {
            text: "my only sister, Lena",
            bin: 1,
            no: "Only one person can be my only sister. The name is extra.",
          },
          {
            text: "the scientist Marie Curie",
            bin: 0,
            no: "There are many scientists. The name tells you which.",
          },
          {
            text: "the first president, George Washington",
            bin: 1,
            no: "There was only one first president. The name is extra.",
          },
        ],
        why: "If it could be many people, the name is needed. If it could be only one person, the name is extra and goes between commas.",
      },
    ],
  },
  {
    id: "g6-list",
    title: "Commas between the items of a list",
    steps: [
      {
        do: "place",
        say: "In a list, a comma follows **every item but the last**.",
        ask: "Drag in both commas.",
        mark: ",",
        text: "The kit holds a lamp^ a rope^ and two batteries.",
        no: "The comma goes after an item, never inside one.",
        why: "A lamp, a rope, and two batteries. Three items, two commas.",
      },
      {
        do: "fill",
        say: "Once a list has started with commas, it keeps going with commas.",
        text: "The market sells honey, candles[] and wool.",
        tiles: [";", ",", ":"],
        right: 1,
        no: [
          "The first two items are split by a comma, so this one is too.",
          null,
          "A colon would open a list. This list is already open.",
        ],
        why: "Honey, candles, and wool. The same mark all the way through.",
      },
    ],
  },
  {
    id: "g6-swap",
    title: "Between two adjectives only when they can swap places",
    steps: [
      {
        do: "sort",
        say: "Two describing words? Try them **the other way around**.",
        ask: "Do they still sound right?",
        bins: ["Can swap", "Cannot"],
        cards: [
          { text: "cold dark night", bin: 0, no: "Dark cold night sounds fine too." },
          { text: "old stone bridge", bin: 1, no: "Stone old bridge? Nobody says that." },
          { text: "tired hungry hikers", bin: 0, no: "Hungry tired hikers sounds fine too." },
          { text: "small wooden box", bin: 1, no: "Wooden small box? Nobody says that." },
        ],
        why: "If they can swap, a comma goes between them. If not, it does not.",
      },
      {
        do: "fill",
        say: "Swap them in your head first.",
        text: "It was a cold[] dark night.",
        tiles: ["", ","],
        right: 1,
        no: ["A dark, cold night works just as well, so they need a comma.", null],
        why: "Cold and dark each describe the night on their own.",
      },
      {
        do: "fill",
        say: "And this pair?",
        text: "They crossed an old[] stone bridge.",
        tiles: [",", ""],
        right: 1,
        no: ["A stone old bridge? They cannot swap, so no comma.", null],
        why: "Stone bridge is one thing. Old describes all of it.",
      },
    ],
  },
  {
    id: "g6-of",
    title: "No comma beside of, to, in and the like",
    steps: [
      {
        do: "tap",
        say: "Small words such as **of, to, in** and **with** hold a phrase together.",
        ask: "Tap the comma that breaks one apart.",
        text: "The owner {of,} the red boat sails every morning, even in winter.",
        then: "fix",
        fix: "of",
        no: "Look for a comma right beside one of the small words.",
        why: "Of the red boat belongs together, so nothing goes in the middle.",
      },
      {
        do: "fill",
        say: "Nothing goes **in front of** them either, when they belong to the verb.",
        text: "She walked slowly[] to the edge of the pier.",
        tiles: [",", ""],
        right: 1,
        no: ["To the edge tells you where she walked. Nothing splits it off.", null],
        why: "She walked slowly to the edge. One smooth line, with no mark in it.",
      },
    ],
  },
  {
    id: "g6-verb",
    title: "No comma between a subject and its verb",
    steps: [
      {
        do: "tap",
        say: "One comma never comes between a **subject** and its **verb**.",
        ask: "Tap the comma that does.",
        text: "The painting over the old {fireplace,} belonged to my aunt.",
        then: "fix",
        fix: "fireplace",
        no: "The subject is the painting, and its verb is belonged. What stands between them?",
        why: "The painting over the old fireplace belonged. The whole subject runs into its verb.",
      },
      {
        do: "fill",
        say: "A long subject may make you want to pause. **Do not**.",
        text: "What the divers found under the ice[] surprised everyone.",
        tiles: [",", ":", ""],
        right: 2,
        no: [
          "What the divers found under the ice is all one subject. No comma before its verb.",
          "What the divers found under the ice cannot stand alone, so no colon.",
          null,
        ],
        why: "What surprised everyone? What the divers found under the ice. That is the subject.",
      },
    ],
  },
  {
    id: "g6-pair",
    title: "No comma between two things joined by and",
    steps: [
      {
        do: "sort",
        say: "Two things need **no comma**. Three or more do.",
        ask: "Which of these need commas?",
        bins: ["Needs commas", "No comma"],
        cards: [
          { text: "a hat and a scarf", bin: 1, no: "Two things joined by and. No comma." },
          { text: "salt pepper and oil", bin: 0, no: "Three things make a list. It needs commas." },
          { text: "the hen and the goat", bin: 1, no: "Two things joined by and. No comma." },
          {
            text: "the hen the goat and the pig",
            bin: 0,
            no: "Three things make a list. It needs commas.",
          },
        ],
        why: "Count the things. Two: and is enough. Three: commas.",
      },
      {
        do: "fill",
        say: "Count what the storm damaged.",
        text: "The storm damaged the dock[] and two fishing boats.",
        tiles: [",", ""],
        right: 1,
        no: ["The dock and two boats. That is two things, so no comma.", null],
        why: "Two things joined by and need nothing else.",
      },
    ],
  },
  {
    id: "g6-that",
    title: "No comma beside that",
    steps: [
      {
        do: "tap",
        say: "**That** leads straight into what comes next.",
        ask: "Tap the comma that gets in its way.",
        text: "The sign {said,} that the bridge was closed.",
        then: "fix",
        fix: "said",
        no: "Look right beside the word that.",
        why: "What did the sign say? That the bridge was closed. One idea, no comma.",
      },
      {
        do: "fill",
        say: "It works with any verb of saying, thinking or finding.",
        text: "The study found[] that the bees could remember a face.",
        tiles: [":", "", ","],
        right: 1,
        no: [
          "The study found cannot stand alone here, so no colon.",
          null,
          "That leads straight on from found. No comma.",
        ],
        why: "Found that. Said that. Believed that. Nothing goes between them.",
      },
    ],
  },
];

export default parts;
