import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-radical-and-rational-equations-check",
    title: "Solve, then check",
    steps: [
      {
        do: "choose",
        say: "A square root is **never negative**.",
        text: "$\\sqrt{x + 7} = x - 5$ gave two answers: 9 and 2.",
        ask: "Put them back in. Which one really works?",
        options: ["Only $9$", "Only $2$", "Both"],
        right: 0,
        no: [
          null,
          "With 2 it says $\\sqrt{9} = -3$, and a root is never negative.",
          "With 2 it says $\\sqrt{9} = -3$. That one fails.",
        ],
        why: "$\\sqrt{16} = 4$ and $9 - 5 = 4$. The 2 came from squaring, so it is out.",
      },
      {
        do: "work",
        say: "Get the root **alone** before you square.",
        text: "$\\sqrt{x + 1} + 1 = x$",
        at: { x: 3 },
        lines: [
          {
            say: "Get the root alone",
            show: "$\\sqrt{x + 1} = x - 1$",
            wrong: ["$x + 1 + 1 = x^2$"],
            no: ["That squares too soon, and squares each term on its own."],
          },
          {
            say: "Square both sides",
            show: "$x + 1 = x^2 - 2x + 1$",
            wrong: ["$x + 1 = x^2 - 1$", "$x + 1 = x^2 + 1$"],
            no: [
              "$(x - 1)^2$ has a middle term: $x^2 - 2x + 1$.",
              "$(x - 1)^2$ has a middle term: $x^2 - 2x + 1$.",
            ],
          },
          { say: "Move it all over", show: "$0 = x(x - 3)$" },
          {
            say: "It gives 0 and 3. Check both.",
            show: "$x = 3$",
            wrong: ["$x = 0$"],
            no: ["Put 0 in: $\\sqrt{1} + 1$ is 2, not 0."],
          },
        ],
        why: "$\\sqrt{4} + 1 = 3$. Only 3 passes the check.",
      },
    ],
  },
  {
    id: "m-radical-and-rational-equations-bottom",
    title: "A bottom is never zero",
    steps: [
      {
        do: "fill",
        say: "First ask which $x$ would make a bottom **zero**.",
        text: "$\\frac{x}{x - 4} = \\frac{4}{x - 4} + x$ can never have $x =$ []",
        tiles: ["$0$", "$4$", "$-4$"],
        right: 1,
        no: [
          "At 0 the bottom is $-4$. That is fine.",
          null,
          "At $-4$ the bottom is $-8$. That is fine.",
        ],
        why: "At 4 the bottom is 0, so 4 is out before you start.",
      },
      {
        do: "work",
        say: "Multiply **every** term by the bottom.",
        text: "$\\frac{x}{x - 4} = \\frac{4}{x - 4} + x$",
        at: { x: 1 },
        lines: [
          {
            say: "Times $x - 4$",
            show: "$x = 4 + x(x - 4)$",
            wrong: ["$x = 4 + x$"],
            no: ["The last $x$ gets multiplied by $x - 4$ too."],
          },
          {
            say: "Move it all over",
            show: "$x^2 - 5x + 4 = 0$",
            wrong: ["$x^2 - 4x + 4 = 0$"],
            no: ["$-4x$ and $-x$ make $-5x$."],
          },
          {
            say: "It gives 1 and 4. Which one stays?",
            show: "$x = 1$",
            wrong: ["$x = 4$"],
            no: ["4 makes the bottom zero, so it can never be a solution."],
          },
        ],
        why: "The algebra handed you a 4, and the bottom threw it out.",
      },
    ],
  },
];

export default parts;
