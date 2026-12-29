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
  {
    id: "m-solving-linear-equations-expression",
    title: "Asked for an expression? Look for it first",
    steps: [
      {
        do: "choose",
        say: "Sometimes the expression you need is already in the equation.",
        text: "$4(x + 6) = 52$. What is the value of $x + 6$?",
        at: { x: 7 },
        options: ["$7$", "$13$", "$208$"],
        right: 1,
        no: [
          "That is $x$. The question asks for $x + 6$.",
          null,
          "4 multiplies $x + 6$, so divide 52 by 4. Do not multiply.",
        ],
        why: "Keep $x + 6$ whole and divide by 4: $x + 6 = 13$. You never need $x$.",
      },
      {
        do: "work",
        say: "The same parentheses on **both sides**? Treat them as one thing.",
        text: "If $7(x + 2) = 4(x + 2) + 27$, what is the value of $x + 2$?",
        at: { x: 7 },
        lines: [
          {
            say: "Take $4(x + 2)$ from both sides",
            show: "$3(x + 2) = 27$",
            wrong: ["$11(x + 2) = 27$"],
            no: ["That adds. Take 4 of them away from 7 of them."],
          },
          {
            say: "Divide by 3",
            show: "$x + 2 = 9$",
            wrong: ["$x + 2 = 7$"],
            no: ["7 is $x$. The question asks for $x + 2$."],
          },
        ],
        why: "Seven of them minus four of them is three of them.",
      },
      {
        do: "work",
        say: "Sometimes one side is a **multiple** of the expression.",
        text: "If $9x + 15 = 42$, what is the value of $3x + 5$?",
        at: { x: 3 },
        lines: [
          {
            say: "Find $3x + 5$ inside $9x + 15$",
            show: "$9x + 15 = 3(3x + 5)$",
            wrong: ["$9x + 15 = 3(3x + 15)$"],
            no: ["Take 3 out of both terms: 15 is 3 times 5."],
          },
          {
            say: "Divide both sides by 3",
            show: "$3x + 5 = 14$",
            wrong: ["$3x + 5 = 42$", "$3x + 5 = 126$"],
            no: ["The 42 has to be divided by 3 too.", "Divide 42 by 3. Do not multiply."],
          },
        ],
        why: "One division gives the answer, without finding $x$.",
      },
      {
        do: "fill",
        say: "A multiple can go up as well.",
        text: "If $2x - 3 = 8$, then $10x - 15 =$ []",
        at: { x: 5.5 },
        tiles: ["$8$", "$13$", "$40$"],
        right: 2,
        no: [
          "$10x - 15$ is 5 times $2x - 3$, so the 8 changes too.",
          "Multiply 8 by 5. Do not add.",
          null,
        ],
        why: "Every term is multiplied by 5, so the 8 becomes 40.",
      },
    ],
  },
];

export default parts;
