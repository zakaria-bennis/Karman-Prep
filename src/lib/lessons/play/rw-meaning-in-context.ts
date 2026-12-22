import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-meaning-in-context-many",
    title: "One word, many meanings",
    steps: [
      {
        do: "sort",
        say: "The word you know may mean something else **here**.",
        ask: "What does **bright** mean in each one?",
        bins: ["Full of light", "Clever"],
        cards: [
          { text: "The room was bright at noon.", bin: 0, no: "At noon, a room is full of light." },
          {
            text: "It was a bright idea.",
            bin: 1,
            no: "An idea gives no light. It is a clever one.",
          },
          {
            text: "She taught a bright young student.",
            bin: 1,
            no: "A student does not shine. She learns fast.",
          },
          { text: "A bright star hung over the bay.", bin: 0, no: "A star gives light." },
        ],
        why: "The same word four times. The sentence decides what it means.",
      },
      {
        do: "tap",
        say: "The clue is often right **after** the word.",
        text: "Her theory did not <u>hold</u> for very cold metal: / {below freezing, her predictions failed every time.} / She had to start again.",
        ask: "Tap the part that tells you what hold means here.",
        no: "Which part says what went wrong with the theory?",
        why: "Her predictions failed. So it did not hold means it did not stay true.",
      },
    ],
  },
  {
    id: "rw-meaning-in-context-swap",
    title: "Swap in your word",
    steps: [
      {
        do: "fill",
        say: "Put your meaning in, and see if the sentence says the same.",
        text: "Her theory did not [] for very cold metal: below freezing, her predictions failed every time.",
        tiles: ["grip", "contain", "remain true"],
        right: 2,
        no: [
          "Hands hold and grip. A theory cannot grip.",
          "A box can hold something. A theory does not contain metal.",
          null,
        ],
        why: "It did not remain true. The same meaning, in plainer words.",
      },
      {
        do: "choose",
        say: "Check the **feeling** as well as the idea.",
        text: "The reviewer found the ending a little <u>flat</u>: the last chapter simply stops, with no surprise.",
        options: ["smooth and level", "not exciting", "a disaster"],
        right: 1,
        no: [
          "That is a flat road. A story has no surface.",
          null,
          "Too strong. The reviewer said only a little flat.",
        ],
        why: "No surprise, so it was not exciting. And only a little, so not a disaster.",
      },
    ],
  },
];

export default parts;
