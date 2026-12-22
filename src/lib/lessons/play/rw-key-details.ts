import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-key-details-find",
    title: "The answer is a line you can point to",
    steps: [
      {
        do: "tap",
        say: "Find the line that answers the question. **Point to it.**",
        ask: "Why do sea otters wrap themselves in kelp?",
        text: "Sea otters rest in groups called rafts. / {To keep from drifting apart while they sleep,} / they sometimes wrap themselves in kelp, / a tall seaweed rooted to the sea floor.",
        no: "Which piece tells you the reason?",
        why: "To keep from drifting apart. If you can point to it, it is the answer.",
      },
      {
        do: "choose",
        say: "The right choice says the same thing in **new words**.",
        ask: "Which one says that?",
        options: [
          "To hide from sharks",
          "To form the groups called rafts",
          "So that they do not float away in their sleep",
        ],
        right: 2,
        no: [
          "It may even be true, but the text never says it.",
          "Rafts is in the text, but it is not the reason for the kelp.",
          null,
        ],
        why: "Drift and float away, sleep and asleep. New words, the same meaning.",
      },
    ],
  },
  {
    id: "rw-key-details-match",
    title: "Find, then match",
    steps: [
      {
        do: "tap",
        say: "A wrong choice can use the text's own words **about something else**.",
        ask: "What tripled? Tap it.",
        text: "The railroad / reached Millbrook in 1850. / Within ten years, / {the town's population} / had tripled. / The old ferry company / lost most of its business and closed.",
        no: "Look just before the word tripled.",
        why: "The population tripled. A choice that says the ferry tripled would be a trap.",
      },
      {
        do: "choose",
        say: "So check **who** did **what**.",
        ask: "What happened to the ferry company?",
        options: [
          "It tripled in size.",
          "It lost its customers and shut down.",
          "It carried goods by rail.",
        ],
        right: 1,
        no: [
          "The town tripled, not the ferry company.",
          null,
          "Two true pieces glued together. The text never says it.",
        ],
        why: "Lost most of its business and closed: lost its customers and shut down.",
      },
    ],
  },
];

export default parts;
