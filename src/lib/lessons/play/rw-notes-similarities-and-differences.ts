import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-similarities-and-differences-both",
    title: "Both things have to be there",
    steps: [
      {
        do: "sort",
        say: "Some words say **alike**. Some say **different**.",
        bins: ["Alike", "Different"],
        cards: [
          { text: "both", bin: 0, no: "Both says the same about two things." },
          { text: "while", bin: 1, no: "While sets one thing against another." },
          { text: "unlike", bin: 1, no: "Unlike says they are not the same." },
          { text: "like", bin: 0, no: "Like says they are the same in some way." },
          { text: "whereas", bin: 1, no: "Whereas sets one thing against another." },
        ],
        why: "Look for these words first. They tell you what a choice does.",
      },
      {
        do: "choose",
        say: "A comparison needs **both** things in it.",
        ask: "The goal is a difference in how a violin and a cello are held. Which one does it?",
        options: [
          "A cello rests on the floor.",
          "A violin is held under the chin, while a cello rests on the floor.",
          "Violins and cellos are both usually played with a bow.",
        ],
        right: 1,
        no: [
          "It has only the cello. Different from what?",
          null,
          "It says how they are alike, and it is not about holding them.",
        ],
        why: "Violin and cello, joined by while. Two things, one difference.",
      },
      {
        do: "choose",
        say: "A difference in **size, length or time** often uses a comparing word, such as longer than.",
        ask: "The goal is to compare the heights of two towers. Which one does that?",
        options: [
          "The north tower was built in 1902.",
          "Both towers stand beside the river.",
          "The north tower is taller than the south tower.",
        ],
        right: 2,
        no: [
          "That is a date, and only one tower.",
          "That is where the towers stand, not how tall they are.",
          null,
        ],
        why: "Both towers, one comparison: taller than.",
      },
    ],
  },
  {
    id: "rw-notes-similarities-and-differences-goal",
    title: "Goal first",
    steps: [
      {
        do: "tap",
        say: "Read the goal, and take only two things from it: **who**, and **alike or different**.",
        ask: "Tap the word that says which kind you need.",
        text: "The student wants / to emphasize / {a similarity} / between Venus and Earth.",
        no: "Alike, or different? One of these pieces says it.",
        why: "A similarity: you need a both or a like, with Venus and Earth in it.",
      },
      {
        do: "choose",
        say: "Now the choices. Leave the notes alone.",
        ask: "Which one gives a similarity between Venus and Earth?",
        options: [
          "Venus is hot enough to melt lead, while Earth has liquid water.",
          "Venus and Earth are both rocky planets.",
          "Venus spins in the opposite direction from most planets.",
        ],
        right: 1,
        no: ["While: that is a difference.", null, "Earth is not in it at all."],
        why: "Both planets, and the word both. Done, without reading one note.",
      },
    ],
  },
];

export default parts;
