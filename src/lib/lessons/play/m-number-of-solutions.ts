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
        ask: "How many solutions are there?",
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
        ask: "How many solutions does this equation have?",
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
        ask: "Which $x$ term gives no solution?",
        text: "$2x + 10 =$ [] $+\\,4$",
        tiles: ["$2x$", "$4x$", "$10x$"],
        right: 0,
        no: [
          null,
          "$2x$ and $4x$ are different, so there would be exactly one solution.",
          "$2x$ and $10x$ are different, so there would be exactly one solution.",
        ],
        why: "The $x$ terms match and 10 is not 4, so no number works.",
      },
    ],
  },
  {
    id: "m-number-of-solutions-systems",
    title: "Two equations are two lines",
    steps: [
      {
        do: "move",
        say: "A system has **no solution** when its two lines never meet.",
        ask: "Tilt the gold line until the two lines never meet.",
        scene: {
          kind: "line",
          x: [-5, 5],
          y: [-5, 5],
          from: [1, 3],
          to: [-2, 3],
          only: "m",
          draw: [{ line: [-2, -1], label: "y = −2x − 1", tone: "blue" }],
        },
        no: "The blue line falls 2 for each step right. Do the same from 3.",
        why: "The same slope and different crossings on the $y$-axis: parallel lines.",
      },
      {
        do: "sort",
        say: "Match the $x$ and $y$ parts first. Then look at the numbers.",
        ask: "How many solutions does the system have?",
        bins: ["None", "Infinitely many"],
        cards: [
          {
            text: "$y = 3x + 1$ and $y = 3x - 4$",
            bin: 0,
            no: "The slopes match, but 1 and $-4$ differ. The lines are parallel.",
          },
          {
            text: "$x + y = 5$ and $2x + 2y = 10$",
            bin: 1,
            no: "Double the first equation and you get the second. They are one line.",
          },
          {
            text: "$x - y = 2$ and $3x - 3y = 9$",
            bin: 0,
            no: "Triple the first: $3x - 3y = 6$, not 9. The lines are parallel.",
          },
          {
            text: "$y = 4 - x$ and $x + y = 4$",
            bin: 1,
            no: "Add $x$ to both sides of the first and you get the second. They are one line.",
          },
        ],
        why: "Parallel lines share no point. One line written twice shares every point.",
      },
      {
        do: "choose",
        say: "**No solution** means the $x$ and $y$ parts match, but the numbers do not.",
        ask: "Which one goes with $3x + 2y = 7$ to give no solution?",
        options: ["$6x + 4y = 14$", "$6x + 4y = 10$", "$6x + 2y = 7$"],
        right: 1,
        no: [
          "Halve it: $3x + 2y = 7$. Everything matches, so it is the same line.",
          null,
          "The $x$ parts do not match when the $y$ parts do, so the lines cross.",
        ],
        why: "Halve it: $3x + 2y = 5$. The same left side cannot be 7 and 5 at once.",
      },
      {
        do: "work",
        say: "To find a constant, make one part match. Then the others have to follow.",
        text: "$3x - 4y = 5$ and $kx + 12y = 8$ have no solution. What is $k$?",
        lines: [
          {
            say: "Multiply the first by $-3$, to get $12y$",
            show: "$-9x + 12y = -15$",
            wrong: ["$-9x + 12y = 5$", "$-9x - 12y = -15$"],
            no: ["The 5 has to be multiplied too.", "$-3$ times $-4$ is $+12$."],
          },
          {
            say: "Match the $x$ parts",
            show: "$k = -9$",
            wrong: ["$k = 3$", "$k = 9$"],
            no: ["3 is there before you multiply by $-3$.", "$-3$ times 3 is $-9$. Keep the sign."],
          },
          {
            say: "Check the numbers",
            show: "$-15$ and 8 differ, so no solution",
            wrong: ["$-15$ and 8 differ, so infinitely many"],
            no: ["Infinitely many needs the numbers to match as well."],
          },
        ],
        why: "The same left side cannot be $-15$ and 8 at once, so the lines never meet.",
      },
    ],
  },
];

export default parts;
