import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-number-of-solutions-three",
    title: "One, none, or every number",
    steps: [
      {
        do: "choose",
        say: "Sometimes the $x$ terms cancel, and only numbers are left.",
        ask: "What does this one tell you?",
        text: "$2x + 10 = 2x + 4$ becomes $10 = 4$",
        options: ["No solution", "One solution", "Every number works"],
        right: 0,
        no: [
          null,
          "No $x$ is left, so no single number can be the answer.",
          "10 is never 4, whatever $x$ is.",
        ],
        why: "10 is never 4. No $x$ can make a false line true.",
      },
      {
        do: "sort",
        say: "The $x$ terms cancelled. Look at what is left.",
        ask: "True, or false?",
        bins: ["None", "Infinitely many"],
        cards: [
          { text: "$8 = 8$", bin: 1, no: "8 is always 8, so every $x$ works." },
          { text: "$-3 = 5$", bin: 0, no: "This is never true, so no $x$ works." },
          { text: "$0 = 0$", bin: 1, no: "0 is always 0, so every $x$ works." },
          { text: "$0 = 7$", bin: 0, no: "This is never true, so no $x$ works." },
        ],
        why: "A true line: every number works. A false line: none does.",
      },
      {
        do: "choose",
        say: "$x = 0$ is an answer like any other.",
        text: "$5x + 3 = 2x + 3$",
        options: ["No solution", "One solution", "Every number works"],
        right: 1,
        no: [
          "It gives $3x = 0$, so $x = 0$. That is a number, and it works.",
          null,
          "Try $x = 1$: 8 on the left, 5 on the right.",
        ],
        why: "$3x = 0$ gives $x = 0$. One number works, and the number is zero.",
      },
    ],
  },
  {
    id: "m-number-of-solutions-compare",
    title: "Simplify, then compare",
    steps: [
      {
        do: "work",
        say: "Tidy each side first. Then compare.",
        text: "$3(2x - 4) + x = 7x - 12$",
        lines: [
          {
            say: "Multiply the parentheses out.",
            show: "$6x - 12 + x = 7x - 12$",
            wrong: ["$6x - 4 + x = 7x - 12$"],
            no: ["The 3 multiplies the 4 as well."],
          },
          {
            say: "Collect the left side.",
            show: "$7x - 12 = 7x - 12$",
            wrong: ["$6x - 12 = 7x - 12$"],
            no: ["$6x + x$ is $7x$."],
          },
          {
            say: "Compare the two sides.",
            show: "Infinitely many",
            wrong: ["None", "Exactly one"],
            no: [
              "The numbers match too, so it is always true.",
              "Both sides are the same, so every $x$ works.",
            ],
          },
        ],
        why: "The two sides are the same line. Every $x$ makes it true.",
      },
      {
        do: "fill",
        say: "**No solution** needs the same $x$ terms and different numbers.",
        ask: "Which number for $a$?",
        text: "$2x + 10 =$ [] $+\\,4$",
        tiles: ["$2x$", "$4x$", "$10x$"],
        right: 0,
        no: [
          null,
          "$2x$ and $4x$ are different, so there would be exactly one solution.",
          "$2x$ and $10x$ are different, so there would be exactly one solution.",
        ],
        why: "The $x$ terms match and 10 is not 4, so no number works. $a = 2$.",
      },
    ],
  },
];

export default parts;
