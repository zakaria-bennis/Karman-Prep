import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-functions-and-transformations-inside",
    title: "Inside out",
    steps: [
      {
        do: "tap",
        say: "In $f(g(2))$, work from the **inside** out.",
        ask: "Tap what you find first.",
        text: "$f$ / {$(g(2))$}",
        no: "$f$ has to wait. It does not know its input yet.",
        why: "Find $g(2)$ first. Whatever comes out goes into $f$.",
      },
      {
        do: "work",
        say: "What comes out of one goes into the next.",
        text: "$f(x) = x^2 - 3$ and $g(x) = 2x + 1$. What is $f(g(2))$?",
        lines: [
          {
            say: "The inside, $g(2)$",
            show: "$2(2) + 1 = 5$",
            wrong: ["$2^2 - 3 = 1$"],
            no: ["That is $f(2)$. The inside function is $g$."],
          },
          {
            say: "Now 5 goes into $f$",
            show: "$5^2 - 3 = 22$",
            wrong: ["$2(5) + 1 = 11$"],
            no: ["That is $g(5)$. Now it is $f$'s turn."],
          },
        ],
        why: "2 goes into $g$, 5 comes out. 5 goes into $f$, 22 comes out.",
      },
      {
        do: "fill",
        say: "Keep a negative input in its parentheses.",
        text: "If $f(x) = x^2$, then $f(-3) =$ []",
        tiles: ["$-9$", "$9$", "$-6$"],
        right: 1,
        no: [
          "$(-3)^2$ is $-3$ times $-3$, and that is positive.",
          null,
          "Squared means times itself, not times 2.",
        ],
        why: "$(-3)(-3) = 9$.",
      },
    ],
  },
  {
    id: "m-functions-and-transformations-rule",
    title: "Put the input in for every x",
    steps: [
      {
        do: "work",
        say: "Put the input in for **every** $x$. Finish the top and the bottom, then divide.",
        text: "$f(x) = \\frac{x^2 - 4}{x + 1}$. What is $f(5)$?",
        lines: [
          {
            say: "Put 5 in",
            show: "$\\frac{5^2 - 4}{5 + 1}$",
            wrong: ["$\\frac{5^2 - 4}{x + 1}$"],
            no: ["The bottom has an $x$ too. Put 5 in there as well."],
          },
          {
            say: "Work out the top and the bottom",
            show: "$\\frac{21}{6}$",
            wrong: ["$\\frac{6}{6}$"],
            no: ["$5^2$ is 25, not 10."],
          },
          { say: "Simplify", show: "$\\frac{21}{6} = \\frac{7}{2}$" },
        ],
        why: "The input 5 goes in, and $\\frac{7}{2}$ comes out.",
      },
      {
        do: "fill",
        say: "Finish everything **under** the root before you take the root.",
        text: "If $g(x) = \\sqrt{x^2 + 9}$, then $g(4) =$ []",
        tiles: ["$7$", "$5$", "$25$"],
        right: 1,
        no: [
          "That takes the root of 16 and of 9 separately. Add first: $16 + 9$.",
          null,
          "25 is under the root. Now take the root.",
        ],
        why: "$\\sqrt{16 + 9} = \\sqrt{25} = 5$.",
      },
      {
        do: "choose",
        say: "The input can be an **expression**. It goes in the same way, in parentheses.",
        text: "$f(x) = 3x^2 + 1$",
        ask: "What is $f(x + 2)$?",
        options: ["$3x^2 + 3$", "$3(x + 2)^2 + 1$", "$3x^2 + 4 + 1$"],
        right: 1,
        no: [
          "That is $f(x) + 2$. The 2 has to go in with the $x$.",
          null,
          "The square and the 3 reach all of $x + 2$, not only the $x$.",
        ],
        why: "Every $x$ in the rule becomes $(x + 2)$.",
      },
    ],
  },
  {
    id: "m-functions-and-transformations-constant",
    title: "A known point finds the constant",
    steps: [
      {
        do: "work",
        say: "$f(5) = 7$ says that 5 goes **in** and 7 comes **out**. Put both into the rule.",
        text: "$f(x) = \\frac{k}{x - 2} + 1$ and $f(5) = 7$. What is the constant $k$?",
        at: { k: 18 },
        lines: [
          {
            say: "5 for $x$, 7 for the output",
            show: "$\\frac{k}{5 - 2} + 1 = 7$",
            wrong: ["$\\frac{k}{7 - 2} + 1 = 5$"],
            no: ["The number inside the parentheses is the input: $x = 5$."],
          },
          {
            say: "Subtract 1",
            show: "$\\frac{k}{3} = 6$",
            wrong: ["$\\frac{k}{3} = 8$"],
            no: ["The 1 is added on the left, so subtract 1 from 7."],
          },
          {
            say: "Multiply by 3",
            show: "$k = 18$",
            wrong: ["$k = 2$"],
            no: ["$k$ is divided by 3, so multiply both sides by 3."],
          },
        ],
        why: "Check: $\\frac{18}{3} + 1 = 7$.",
      },
      {
        do: "choose",
        say: "A fraction is 0 only when its **top** is 0.",
        text: "$g(x) = \\frac{2x - 10}{x + 3}$",
        ask: "For which $x$ is $g(x) = 0$?",
        options: ["$-3$", "$0$", "$5$"],
        right: 2,
        no: [
          "$-3$ makes the bottom 0, so $g(-3)$ does not exist.",
          "$g(0)$ is $-\\frac{10}{3}$. You need the output to be 0, not the input.",
          null,
        ],
        why: "$2x - 10 = 0$ at $x = 5$, and the bottom is 8 there.",
      },
    ],
  },
];

export default parts;
