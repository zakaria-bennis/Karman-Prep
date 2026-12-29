import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-expanding-and-factoring-boxes",
    title: "Every term meets every term",
    steps: [
      {
        do: "fill",
        say: "Put one factor down the side and one across the top. **Fill every box.**",
        ask: "Three boxes are done: $3x^2$, $2x$ and $-8$. Which one is missing?",
        text: "$(3x + 2)(x - 4) = 3x^2$ [] $+\\,2x - 8$",
        at: { x: 1 },
        tiles: ["$-\\,4x$", "$-\\,12x$", "$+\\,12x$"],
        right: 1,
        no: [
          "It is $3x$ times $-4$, not $x$ times $-4$.",
          null,
          "The 4 has a minus, so the box has one too.",
        ],
        why: "$3x$ times $-4$ is $-12x$. Two times two terms, four boxes.",
      },
      {
        do: "choose",
        say: "Squaring a sum makes four boxes too.",
        ask: "What is $(x + 5)^2$?",
        at: { x: 2 },
        options: ["$x^2 + 25$", "$x^2 + 10x + 25$", "$x^2 + 5x + 25$"],
        right: 1,
        no: [
          "That fills only two of the four boxes. The two middle ones are $5x$ each.",
          null,
          "There are two middle boxes, and each one is $5x$.",
        ],
        why: "$x^2$, then $5x$ twice, then 25.",
      },
      {
        do: "fill",
        say: "A minus in front of a product reaches **all** of it.",
        text: "$x^2 - x(x - 4) = x^2 - x^2$ []",
        at: { x: 3 },
        tiles: ["$-\\,4x$", "$+\\,4x$"],
        right: 1,
        no: ["$-x$ times $-4$. Two minus signs make a plus.", null],
        why: "$-x$ times $-4$ is $+4x$. The two squares cancel, and $4x$ is left.",
      },
      {
        do: "choose",
        say: "Taking away a whole group? The minus reaches **every** term in the group.",
        text: "$(5x^2 + 3x) - (2x^2 - 4x)$",
        ask: "Which expression is equivalent?",
        options: ["$3x^2 - x$", "$3x^2 + 7x$", "$7x^2 - x$"],
        right: 1,
        no: [
          "The minus reaches the $-4x$ too, and makes it $+4x$.",
          null,
          "That adds the second group. Take it away.",
        ],
        why: "$5x^2 - 2x^2 = 3x^2$, and $3x + 4x = 7x$.",
      },
    ],
  },
  {
    id: "m-expanding-and-factoring-back",
    title: "Factoring goes back the other way",
    steps: [
      {
        do: "choose",
        say: "Find two numbers that **multiply** to the last one and **add** to the middle one.",
        text: "$x^2 - 2x - 24$",
        options: ["$4$ and $-6$", "$-4$ and $6$", "$-2$ and $12$"],
        right: 0,
        no: [
          null,
          "They multiply to $-24$, but they add to $+2$.",
          "They multiply to $-24$, but they add to 10.",
        ],
        why: "$4 \\cdot (-6) = -24$ and $4 + (-6) = -2$.",
      },
      {
        do: "work",
        say: "Pull out what they **all** share first.",
        text: "$3x^2 - 6x - 72$",
        at: { x: 1 },
        lines: [
          {
            say: "Pull out the 3",
            show: "$3(x^2 - 2x - 24)$",
            wrong: ["$3(x^2 - 6x - 72)$", "$x^2 - 2x - 24$"],
            no: [
              "The 3 has to come out of all three terms.",
              "The 3 does not disappear. It waits in front.",
            ],
          },
          {
            say: "Factor what is inside",
            show: "$3(x + 4)(x - 6)$",
            wrong: ["$3(x - 4)(x + 6)$", "$(x + 4)(x - 6)$"],
            no: ["Those add to $+2x$. The middle term is $-2x$.", "Keep the 3 in front."],
          },
        ],
        why: "Multiply it out and you are back at $3x^2 - 6x - 72$.",
      },
    ],
  },
];

export default parts;
