// Grammar 4: Colons and dashes.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g4-full",
    title: "A full sentence comes before a colon or a dash",
    steps: [
      {
        do: "sort",
        say: "What comes before a colon must be a **full sentence**.",
        ask: "Could a colon come next?",
        bins: ["Yes", "No"],
        cards: [
          {
            text: "The recipe needs only two spices",
            bin: 0,
            no: "It stands alone, so a colon can follow.",
          },
          { text: "The recipe calls for", bin: 1, no: "Calls for what? It stops in the middle." },
          { text: "He had one rule", bin: 0, no: "It stands alone, so a colon can follow." },
          { text: "His one rule was", bin: 1, no: "Was what? It stops in the middle." },
        ],
        why: "If a period could go there, a colon can.",
      },
      {
        do: "place",
        say: "Find the spot where the full sentence is done.",
        ask: "Drag the colon in.",
        mark: ":",
        text: "The explorer carried three tools^ a compass, a knife, and a map.",
        no: "Read only what comes before the colon. It has to stand alone.",
        why: "The explorer carried three tools. That stands alone, so the colon fits.",
      },
      {
        do: "fill",
        say: "A single dash follows the **same rule**.",
        text: "The cave held one surprise[] a piano.",
        tiles: ["\u2014", ";"],
        right: 0,
        no: [null, "A piano cannot stand alone, so a semicolon does not work."],
        why: "The cave held one surprise. That stands alone, so a dash can follow it.",
      },
    ],
  },
  {
    id: "g4-list",
    title: "A colon can open a list, but not after such as or including",
    steps: [
      {
        do: "fill",
        say: "A colon says: **here it comes**.",
        text: "The soup has four ingredients[] corn, beans, onion, and salt.",
        tiles: [";", ":", ""],
        right: 1,
        no: [
          "The list cannot stand alone, so a semicolon does not work.",
          null,
          "Something has to open the list.",
        ],
        why: "A full sentence, a colon, and then the list it promised.",
      },
      {
        do: "fill",
        say: "**Such as** and **including** already open the list.",
        text: "The island has rare animals, including[] foxes, owls, and a blind lizard.",
        tiles: [":", ""],
        right: 1,
        no: [
          "Including already opens the list, and the words before the colon could not stand alone.",
          null,
        ],
        why: "Including does the colon's job, so no mark goes after it.",
      },
      {
        do: "fill",
        say: "A verb can lead into a list too.",
        text: "Her favorite subjects are[] art, music, and biology.",
        tiles: ["", ":"],
        right: 0,
        no: [null, "Her favorite subjects are... cannot stand alone, so no colon."],
        why: "Are leads straight into the list. Nothing goes between them.",
      },
    ],
  },
  {
    id: "g4-explain",
    title: "A colon or a dash can open an explanation",
    steps: [
      {
        do: "choose",
        say: "After a colon, the second part **explains** the first.",
        ask: "Which ending does that?",
        text: "The crew had a problem: ______",
        options: [
          "The captain was from Maine.",
          "The anchor would not move.",
          "The next day was Sunday.",
        ],
        right: 1,
        no: [
          "That is true of the captain. It does not tell you the problem.",
          null,
          "That tells you the day. It does not tell you the problem.",
        ],
        why: "What was the problem? The anchor would not move.",
      },
      {
        do: "fill",
        say: "Here the second part tells you the reason.",
        text: "The reason was simple[] the batteries were dead.",
        tiles: [",", ":"],
        right: 1,
        no: ["Both sides are full sentences, so a comma alone is too weak.", null],
        why: "The colon points at the answer: the batteries were dead.",
      },
      {
        do: "place",
        say: "A dash does the same, with a little more drama.",
        ask: "Drag it in.",
        mark: "\u2014",
        text: "The old lock finally gave up its secret^ the key had been inside all along.",
        no: "The dash goes after a full sentence, right before the explanation.",
        why: "What was the secret? The key had been inside all along.",
      },
    ],
  },
];

export default parts;
