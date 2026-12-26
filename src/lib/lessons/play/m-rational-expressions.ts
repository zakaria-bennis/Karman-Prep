import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-rational-expressions-cancel",
    title: "Cancel factors, never terms",
    steps: [
      {
        do: "sort",
        say: "You can cancel what is **multiplied**. Never what is added.",
        ask: "Does the 6 cancel?",
        bins: ["Cancels", "Does not"],
        cards: [
          { text: "$\\frac{6x}{6}$", bin: 0, no: "The 6 multiplies the whole top, so it cancels." },
          {
            text: "$\\frac{x + 6}{6}$",
            bin: 1,
            no: "The 6 is added. Try $x = 6$: it is 2, not 6.",
          },
          {
            text: "$\\frac{6(x + 1)}{6}$",
            bin: 0,
            no: "The 6 multiplies the whole top, so it cancels.",
          },
          { text: "$\\frac{6x + 1}{6}$", bin: 1, no: "The 6 multiplies only part of the top." },
        ],
        why: "If it multiplies everything on top and everything below, it cancels.",
      },
      {
        do: "work",
        say: "To divide, **flip** the second one and multiply. Then factor.",
        text: "$\\frac{x^2 - 9}{2x} \\div \\frac{x + 3}{4x^2}$",
        at: { x: 5 },
        lines: [
          {
            say: "Flip and multiply",
            show: "$\\frac{x^2 - 9}{2x} \\cdot \\frac{4x^2}{x + 3}$",
            wrong: ["$\\frac{2x}{x^2 - 9} \\cdot \\frac{x + 3}{4x^2}$"],
            no: ["Flip the second one, not the first."],
          },
          {
            say: "Factor the top",
            show: "$\\frac{(x - 3)(x + 3)}{2x} \\cdot \\frac{4x^2}{x + 3}$",
            wrong: ["$\\frac{(x - 3)(x - 3)}{2x} \\cdot \\frac{4x^2}{x + 3}$"],
            no: ["$x^2 - 9$ is $(x - 3)(x + 3)$, one of each sign."],
          },
          {
            say: "Cancel $x + 3$ and $2x$",
            show: "$2x(x - 3)$",
            wrong: ["$2(x - 3)$"],
            no: ["$4x^2$ over $2x$ is $2x$. One $x$ stays."],
          },
        ],
        why: "Factor first, and what cancels is easy to see.",
      },
    ],
  },
  {
    id: "m-rational-expressions-combine",
    title: "Factor, then combine",
    steps: [
      {
        do: "choose",
        say: "Tops add only when the bottoms **match**.",
        ask: "What is $\\frac{1}{x} + \\frac{1}{2}$?",
        at: { x: 4 },
        options: ["$\\frac{2}{x + 2}$", "$\\frac{2 + x}{2x}$", "$\\frac{1}{2x}$"],
        right: 1,
        no: [
          "Try $x = 2$: a half and a half make 1, but this gives a half.",
          null,
          "Try $x = 2$: a half and a half make 1, but this gives a quarter.",
        ],
        why: "The first one is missing a 2, the second an $x$: $\\frac{2}{2x} + \\frac{x}{2x}$.",
      },
      {
        do: "work",
        say: "Give each top what its bottom is missing.",
        text: "$\\frac{4}{x - 2} - \\frac{3}{x + 2}$",
        at: { x: 3 },
        lines: [
          {
            say: "One bottom for both",
            show: "$\\frac{4(x + 2) - 3(x - 2)}{(x - 2)(x + 2)}$",
            wrong: [
              "$\\frac{4(x - 2) - 3(x + 2)}{(x - 2)(x + 2)}$",
              "$\\frac{4 - 3}{(x - 2)(x + 2)}$",
            ],
            no: [
              "The first bottom already has $x - 2$. It is missing $x + 2$.",
              "Each top has to be multiplied by what its bottom was missing.",
            ],
          },
          {
            say: "Work out the top",
            show: "$\\frac{x + 14}{(x - 2)(x + 2)}$",
            wrong: ["$\\frac{x + 2}{(x - 2)(x + 2)}$"],
            no: ["The minus reaches both terms: $-3x + 6$, so $8 + 6$."],
          },
        ],
        why: "$4x + 8 - 3x + 6$ is $x + 14$.",
      },
    ],
  },
];

export default parts;
