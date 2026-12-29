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
        text: "To keep from drifting apart while they sleep, sea otters sometimes wrap themselves in kelp, a tall seaweed.",
        ask: "Why do sea otters wrap themselves in kelp?",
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
        why: "Drifting apart became floating away. New words, the same meaning.",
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
        text: "The railroad reached Millbrook in 1850. Within ten years, the town's population had tripled. The old ferry company lost most of its business and closed.",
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
  {
    id: "rw-key-details-suggests",
    title: "When the text only suggests the answer",
    steps: [
      {
        do: "sort",
        say: "Read what the question asks for: what the text **states**, or what the text **suggests**.",
        ask: "Which kind is each question?",
        bins: ["States", "Suggests"],
        cards: [
          {
            text: "According to the text, when does the bakery close?",
            bin: 0,
            no: "According to the text: one line gives the answer.",
          },
          {
            text: "What does the text most strongly suggest about the baker?",
            bin: 1,
            no: "The word suggest says that no line gives the answer directly.",
          },
          {
            text: "The text states that the bakery moved for what reason?",
            bin: 0,
            no: "The word states says that one line gives the answer.",
          },
          {
            text: "With which statement would the baker most likely agree?",
            bin: 1,
            no: "Would most likely agree: the baker never says so directly.",
          },
        ],
        why: "For states, find the line. For suggests, find the lines that make the answer follow.",
      },
      {
        do: "tap",
        say: "No line will say the answer. Find the line that **makes the answer follow**.",
        ask: "When does Rosa sell most of her bread? Tap the line that tells you.",
        text: "Rosa bakes once a day, before sunrise. / Her shop stays open from six in the morning until six in the evening. / {By ten, though, her shelves are bare.} / She spends the afternoon planning the next day's loaves.",
        no: "Which line shows when the bread is gone?",
        why: "Bare shelves by ten mean that the bread is sold by ten.",
      },
      {
        do: "choose",
        say: "Take **one small step** from the line, then stop.",
        text: "Rosa bakes once a day, before sunrise. Her shop is open from six until six. By ten, though, her shelves are bare.",
        ask: "What does the text most strongly suggest?",
        options: [
          "Rosa's bread is the best in town.",
          "Rosa sells her bread in the first hours of the day.",
          "Rosa plans to bake twice a day.",
        ],
        right: 1,
        no: [
          "Bread that sells fast may be good, but the text compares Rosa with no other baker.",
          null,
          "That might be a good idea, but no line says that Rosa has such a plan.",
        ],
        why: "Open at six, sold out by ten: the lines allow that much and no more.",
      },
      {
        do: "choose",
        say: "Sometimes the answer follows from **two lines** together.",
        text: "One desert beetle drinks nothing but the fog that settles on its back. In some years, fog comes on fewer than ten mornings.",
        ask: "What does the text most strongly suggest about the beetle?",
        options: [
          "The beetle can live for weeks without a drink.",
          "The beetle finds water under the ground in dry years.",
          "The beetle is slowly dying out.",
        ],
        right: 0,
        no: [
          null,
          "The first line says that the beetle drinks nothing but fog.",
          "No line says that the number of beetles is falling.",
        ],
        why: "Only fog to drink, and fewer than ten foggy mornings a year: long waits must lie between.",
      },
    ],
  },
];

export default parts;
