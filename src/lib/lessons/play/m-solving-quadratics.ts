import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-solving-quadratics-zero",
    title: "Zero, then factor",
    steps: [
      {
        do: "choose",
        say: "If two things multiply to **0**, one of them is 0.",
        ask: "So which $x$ values solve $(x + 7)(x - 4) = 0$?",
        options: ["$7$ and $-4$", "$-7$ and $4$", "$-7$ and $-4$"],
        right: 1,
        no: [
          "Try $x = 7$: 14 times 3 is not 0. The signs turn around.",
          null,
          "Try $x = -4$: 3 times $-8$ is not 0.",
        ],
        why: "$x + 7 = 0$ gives $-7$. $x - 4 = 0$ gives 4.",
      },
      {
        do: "work",
        say: "It only works with 0 on one side. **Move everything over first.**",
        text: "What is the positive solution of $x^2 + 3x = 28$?",
        at: { x: 4 },
        lines: [
          {
            say: "Make one side 0",
            show: "$x^2 + 3x - 28 = 0$",
            wrong: ["$x(x + 3) = 0$", "$x^2 + 3x + 28 = 0$"],
            no: ["The 28 cannot just vanish.", "Take 28 from both sides, so it is $-28$."],
          },
          {
            say: "Multiply to $-28$, add to 3",
            show: "$(x + 7)(x - 4) = 0$",
            wrong: ["$(x - 7)(x + 4) = 0$", "$(x + 14)(x - 2) = 0$"],
            no: ["$-7$ and 4 add to $-3$. The middle is $+3$.", "14 and $-2$ add to 12, not 3."],
          },
          {
            say: "The positive one",
            show: "$x = 4$",
            wrong: ["$x = 7$"],
            no: ["$x + 7 = 0$ gives $-7$, not 7."],
          },
        ],
        why: "$16 + 12 = 28$. It works.",
      },
    ],
  },
  {
    id: "m-solving-quadratics-formula",
    title: "No nice factors? The formula always works",
    steps: [
      {
        do: "fill",
        say: "It starts with **minus** $b$. Here $a = 1$, $b = -4$, $c = -1$.",
        text: "$x^2 - 4x - 1 = 0$, so $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$ starts with []",
        tiles: ["$-4$", "$4$"],
        right: 1,
        no: ["$b$ is already $-4$. Minus $-4$ is $+4$.", null],
        why: "$-(-4) = 4$.",
      },
      {
        do: "work",
        say: "Put the three numbers in.",
        text: "$x^2 - 4x - 1 = 0$",
        lines: [
          {
            say: "Under the root",
            show: "$16 + 4 = 20$",
            wrong: ["$16 - 4 = 12$", "$-16 + 4 = -12$"],
            no: ["$-4(1)(-1)$ is $+4$.", "$(-4)^2$ is $+16$."],
          },
          {
            say: "All of it",
            show: "$x = \\frac{4 \\pm \\sqrt{20}}{2} = \\frac{4 \\pm 2\\sqrt{5}}{2}$",
          },
          {
            say: "The 2 divides the whole top",
            show: "$x = 2 \\pm \\sqrt{5}$",
            wrong: ["$x = 4 \\pm \\sqrt{5}$", "$x = 2 \\pm 2\\sqrt{5}$"],
            no: ["Divide the 4 by 2 as well.", "Divide the $2\\sqrt{5}$ by 2 as well."],
          },
        ],
        why: "Two solutions: one from the plus, one from the minus.",
      },
      {
        do: "sort",
        say: "Only asked **how many**? Look under the root.",
        ask: "Here is $b^2 - 4ac$. Does it have real solutions?",
        bins: ["Yes", "No"],
        cards: [
          { text: "$20$", bin: 0, no: "20 has a square root, so there are two solutions." },
          { text: "$-31$", bin: 1, no: "No real number squared is $-31$." },
          { text: "$0$", bin: 0, no: "The root of 0 is 0, so there is exactly one solution." },
          { text: "$-4$", bin: 1, no: "No real number squared is $-4$." },
        ],
        why: "Above 0: two. Exactly 0: one. Below 0: none.",
      },
    ],
  },
];

export default parts;
