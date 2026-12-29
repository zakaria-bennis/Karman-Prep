import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-main-purpose-why",
    title: "Why did the author write this?",
    steps: [
      {
        do: "choose",
        say: "A purpose is a **verb** and what it is about: to explain, to show, to correct.",
        text: "Many people believe that bats are blind. In fact, most bats see quite well.",
        ask: "What is the author doing here?",
        options: [
          "Correcting a common belief",
          "Describing where bats live",
          "Attacking a scientist",
        ],
        right: 0,
        no: [
          null,
          "Nothing here says where they live.",
          "No scientist is mentioned, and no one is attacked.",
        ],
        why: "Many people believe, then in fact. That is someone setting it right.",
      },
      {
        do: "tap",
        say: "Look hard at the **turn**. The purpose usually shows there.",
        ask: "Tap the words where this one turns.",
        text: "Many people believe / that bats are blind. / {In fact,} / most bats see quite well, / and some even see colors.",
        no: "Where does it leave the old belief behind?",
        why: "In fact. After it comes what the author wants you to know.",
      },
    ],
  },
  {
    id: "rw-main-purpose-verb",
    title: "Verb plus target",
    steps: [
      {
        do: "sort",
        say: "Some verbs need an author who **takes a side**.",
        ask: "Would a text that only informs do this?",
        bins: ["Yes", "No"],
        cards: [
          { text: "to explain", bin: 0, no: "Explaining is informing." },
          { text: "to criticize", bin: 1, no: "To criticize is to find fault. That takes a side." },
          { text: "to describe", bin: 0, no: "Describing is informing." },
          { text: "to argue", bin: 1, no: "To argue is to take a side." },
        ],
        why: "If the author only gives information, pick a verb that only informs.",
      },
      {
        do: "choose",
        say: "Then check that it covers the **whole** text.",
        text: "Marisol sat down, and the keys looked strange. Then her hands began to move, and the notes rang out clear. She let out a breath she had not known she was holding.",
        options: [
          "To describe the piano at a recital",
          "To show her nerves giving way to calm",
          "To criticize recitals for being stressful",
        ],
        right: 1,
        no: ["The keys are only one detail.", null, "No one finds fault with recitals here."],
        why: "Strange keys at the start, a breath let out at the end. It covers both.",
      },
    ],
  },
];

export default parts;
