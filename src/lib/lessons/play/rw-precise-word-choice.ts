import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-precise-word-choice-clue",
    title: "Find the clue before you look at the words",
    steps: [
      {
        do: "tap",
        say: "Somewhere in the text, a **clue** tells you what the blank means.",
        ask: "Tap the piece that tells you what the new menu is like.",
        text: "The old menu was crowded. / The new one, / by contrast, / is ______: / {it lists just six plates.}",
        no: "Which piece tells you what the new menu is like?",
        why: "Just six plates. So the word in the blank means something like short or simple.",
      },
      {
        do: "sort",
        say: "Some clues **match** the blank. Some **flip** it.",
        ask: "What does each word do?",
        bins: ["Match", "Flip"],
        cards: [
          { text: "and", bin: 0, no: "And goes on in the same direction." },
          { text: "although", bin: 1, no: "Although sets one thing against another." },
          { text: "by contrast", bin: 1, no: "By contrast turns the meaning around." },
          { text: "for example", bin: 0, no: "For example shows the same idea at work." },
          { text: "but", bin: 1, no: "But turns the meaning around." },
        ],
        why: "A match word: the blank agrees with the clue. A flip word: it is the opposite.",
      },
    ],
  },
  {
    id: "rw-precise-word-choice-fill",
    title: "Fill it yourself",
    steps: [
      {
        do: "choose",
        say: "Put in **your own** simple word first.",
        text: "The new phone's battery lasts 21 hours. Last year's lasted 20. Reviewers called the change ______, since most people would barely notice.",
        ask: "Which one would you put in?",
        options: ["huge", "small", "expensive"],
        right: 1,
        no: [
          "21 against 20, and people would barely notice.",
          null,
          "Nothing here is about money.",
        ],
        why: "One hour more, barely noticed: small. Now look for a choice that means small.",
      },
      {
        do: "fill",
        say: "Now find the choice **closest to your word**.",
        text: "Reviewers called the change [], since most people would barely notice.",
        tiles: ["dramatic", "costly", "modest"],
        right: 2,
        no: [
          "Dramatic means large and exciting. Your word was small.",
          "Costly fits a phone, but not this sentence. Your word was small.",
          null,
        ],
        why: "Modest means not large. It says what you already said.",
      },
      {
        do: "fill",
        say: "Watch the **size** of the word, too.",
        text: "A few branches fell in the storm. It left the park [].",
        tiles: ["destroyed", "untidy", "better"],
        right: 1,
        no: [
          "A few branches do not destroy a park. Too strong.",
          null,
          "Fallen branches make nothing better.",
        ],
        why: "A few branches on the ground: untidy. The right idea, at the right size.",
      },
    ],
  },
];

export default parts;
