import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-solving-linear-equations-sides",
    title: "The same move on both sides",
    steps: [
      {
        do: "work",
        say: "Get $x$ alone, one move at a time.",
        text: "$3x - 17 = 4$",
        at: { x: 7 },
        lines: [
          {
            say: "Undo the $-17$ first.",
            show: "$3x = 21$",
            wrong: ["$3x = -13$"],
            no: ["Add 17 on both sides: $4 + 17$."],
          },
          {
            say: "Now undo the 3.",
            show: "$x = 7$",
            wrong: ["$x = 18$"],
            no: ["The 3 multiplies $x$, so divide by 3. Do not subtract it."],
          },
        ],
        why: "Put 7 back in: $3(7) - 17$ is 4. It works.",
      },
      {
        do: "fill",
        say: "A minus in front of parentheses reaches **every** term inside.",
        text: "$-2(x - 3) = -2x$ []",
        at: { x: 1 },
        tiles: ["$-\\,6$", "$+\\,6$", "$-\\,3$"],
        right: 1,
        no: [
          "The $-2$ also multiplies $-3$. Two minus signs make a plus.",
          null,
          "The $-2$ has to multiply the 3 as well.",
        ],
        why: "$-2$ times $x$ is $-2x$, and $-2$ times $-3$ is $+6$.",
      },
      {
        do: "fill",
        say: "To clear fractions, multiply **every** term by the same number.",
        ask: "Here it is 6. What does the 8 become?",
        text: "$\\frac{x}{3} + \\frac{x + 1}{2} = 8$ becomes $2x + 3(x + 1) =$ []",
        at: { x: 9 },
        tiles: ["$8$", "$14$", "$48$"],
        right: 2,
        no: [
          "The 8 is a term too. It gets multiplied by 6 like the others.",
          "Multiply 8 by 6. Do not add.",
          null,
        ],
        why: "6 times 8 is 48. Whole numbers do not get skipped.",
      },
    ],
  },
  {
    id: "m-solving-linear-equations-clear",
    title: "Clear, then collect",
    steps: [
      {
        do: "work",
        say: "First clear the parentheses. Then collect the $x$ terms.",
        text: "$5(x - 3) - 2(x + 1) = 4$",
        at: { x: 7 },
        lines: [
          {
            say: "Multiply both parentheses out.",
            show: "$5x - 15 - 2x - 2 = 4$",
            wrong: ["$5x - 15 - 2x + 2 = 4$", "$5x - 3 - 2x - 1 = 4$"],
            no: [
              "The $-2$ also multiplies the $+1$, which gives $-2$.",
              "The 5 and the $-2$ multiply both terms inside, not only $x$.",
            ],
          },
          {
            say: "Collect what is alike.",
            show: "$3x - 17 = 4$",
            wrong: ["$3x - 13 = 4$", "$7x - 17 = 4$"],
            no: ["$-15$ and $-2$ make $-17$.", "$5x - 2x$ is $3x$."],
          },
          { say: "Add 17, then divide by 3.", show: "$x = 7$" },
        ],
        why: "Clear, collect, divide. The same three moves every time.",
      },
      {
        do: "choose",
        say: "Read the question to its end before you answer.",
        text: "If $2x + 3 = 13$, what is the value of $x - 4$?",
        options: ["$5$", "$1$", "$9$"],
        right: 1,
        no: [
          "That is $x$. The question asks for $x - 4$.",
          null,
          "That is $x + 4$. The question asks for $x - 4$.",
        ],
        why: "$x$ is 5, so $x - 4$ is 1. The 5 is always waiting among the choices.",
      },
    ],
  },
];

export default parts;
