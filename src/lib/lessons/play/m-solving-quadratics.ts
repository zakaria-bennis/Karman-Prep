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
        do: "choose",
        say: "No $x$ term? Get $x^2$ alone and take the root, **plus and minus**.",
        ask: "What is the negative solution of $x^2 - 5 = 31$?",
        options: ["$-6$", "$-36$", "$-18$"],
        right: 0,
        no: [null, "36 is $x^2$. Take its root.", "Take the root of 36. Do not halve it."],
        why: "$x^2 = 36$, so $x = 6$ or $x = -6$.",
      },
      {
        do: "work",
        say: "Factoring only helps when one side is 0. **Move everything over first.**",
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
        say: "The quadratic formula starts with **minus** $b$. Here $a = 1$, $b = -4$, $c = -1$.",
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
        do: "fill",
        say: "Some questions show the formula's answer with **one number missing**.",
        text: "One solution of $x^2 + 7x + 4 = 0$ is $\\frac{-7 + \\sqrt{k}}{2}$. So $k =$ []",
        tiles: ["$65$", "$33$", "$45$"],
        right: 1,
        no: [
          "Under the root, $4ac$ is subtracted: $49 - 16$.",
          null,
          "Under the root is $7^2 - 4 \\cdot 1 \\cdot 4$. You left out the first 4.",
        ],
        why: "$k$ stands where $b^2 - 4ac$ stands: $49 - 16 = 33$.",
      },
    ],
  },
  {
    id: "m-solving-quadratics-sum",
    title: "Sum or product: no solving needed",
    steps: [
      {
        do: "choose",
        say: "The two solutions of $ax^2 + bx + c = 0$ **add** to $-\\frac{b}{a}$.",
        ask: "What is the sum of the solutions of $2x^2 - 14x + 5 = 0$?",
        options: ["$14$", "$-7$", "$7$"],
        right: 2,
        no: [
          "Divide by $a$ too, and $a$ is 2.",
          "The sum is **minus** $b$ over $a$, and $b$ is $-14$.",
          null,
        ],
        why: "$-\\frac{-14}{2} = 7$. You never had to find the two solutions.",
      },
      {
        do: "fill",
        say: "The two solutions **multiply** to $\\frac{c}{a}$.",
        text: "The product of the solutions of $3x^2 + 4x - 24 = 0$ is []",
        tiles: ["$-24$", "$-8$", "$8$"],
        right: 1,
        no: ["Divide by $a$ too, and $a$ is 3.", null, "$c$ is $-24$, so keep the minus sign."],
        why: "$\\frac{-24}{3} = -8$.",
      },
      {
        do: "choose",
        say: "Asked for an **expression**? Look for the expression in the equation.",
        ask: "If $(x + 5)^2 = 40$, what is $x^2 + 10x$?",
        options: ["$40$", "$65$", "$15$"],
        right: 2,
        no: [
          "$(x + 5)^2$ is $x^2 + 10x + 25$. The 25 is still in the 40.",
          "Subtract the 25. You added it.",
          null,
        ],
        why: "$x^2 + 10x + 25 = 40$, so $x^2 + 10x = 15$.",
      },
    ],
  },
  {
    id: "m-solving-quadratics-story",
    title: "A story that leads to a quadratic",
    steps: [
      {
        do: "work",
        say: "Write the equation, make one side 0, and keep the solution that **fits the story**.",
        text: "A garden is 4 feet longer than it is wide. Its area is 96 square feet. How wide is it?",
        at: { w: 8 },
        lines: [
          {
            say: "Width times length is the area",
            show: "$w(w + 4) = 96$",
            wrong: ["$w + (w + 4) = 96$", "$4w^2 = 96$"],
            no: [
              "Area multiplies the two sides. It does not add them.",
              "4 feet **longer** means $w + 4$, not 4 times $w$.",
            ],
          },
          { say: "Make one side 0", show: "$w^2 + 4w - 96 = 0$" },
          {
            say: "Multiply to $-96$, add to 4",
            show: "$(w + 12)(w - 8) = 0$",
            wrong: ["$(w - 12)(w + 8) = 0$"],
            no: ["$-12$ and 8 add to $-4$. The middle is $+4$."],
          },
          {
            say: "A width is positive",
            show: "$w = 8$",
            wrong: ["$w = 12$"],
            no: ["$w + 12 = 0$ gives $-12$, and a width cannot be negative."],
          },
        ],
        why: "8 feet wide and 12 feet long: $8 \\cdot 12 = 96$.",
      },
    ],
  },
];

export default parts;
