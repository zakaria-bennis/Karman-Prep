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
  {
    id: "m-radical-and-rational-equations-asked",
    title: "Answer what is asked",
    steps: [
      {
        do: "choose",
        say: "Read what the question wants. Sometimes you **never need** $x$ alone.",
        text: "$\\sqrt{x + 4} = 5$",
        ask: "What is the value of $x + 4$?",
        options: ["$21$", "$25$", "$5$"],
        right: 1,
        no: [
          "21 is $x$. The question asks for $x + 4$.",
          null,
          "5 is the root of $x + 4$. Square it.",
        ],
        why: "Square both sides: $x + 4 = 25$. That is already the answer.",
      },
      {
        do: "choose",
        say: "A fraction is 0 when its **top** is 0 and its bottom is not.",
        text: "$\\frac{(x - 2)(x - 5)}{x - 1} = 0$",
        ask: "What is the sum of the solutions?",
        options: ["$8$", "$-7$", "$7$"],
        right: 2,
        no: [
          "That adds 1 too, but 1 makes the bottom 0.",
          "$x - 2 = 0$ gives $x = 2$, not $-2$.",
          null,
        ],
        why: "The top is 0 at 2 and at 5, and $2 + 5 = 7$.",
      },
      {
        do: "work",
        say: "The solution is given, and a letter is missing? **Put the solution in.**",
        text: "$\\frac{a}{x - 1} = 3$ has the solution $x = 5$. What is $a$?",
        lines: [
          {
            say: "Put 5 in for $x$",
            show: "$\\frac{a}{4} = 3$",
            wrong: ["$\\frac{5}{x - 1} = 3$"],
            no: ["5 is the value of $x$, not of $a$."],
          },
          {
            say: "Multiply both sides by 4",
            show: "$a = 12$",
            wrong: ["$a = \\frac{3}{4}$"],
            no: ["That divides by 4. Multiply both sides by 4."],
          },
        ],
        why: "Check: $\\frac{12}{5 - 1} = 3$.",
      },
    ],
  },
];

export default parts;
