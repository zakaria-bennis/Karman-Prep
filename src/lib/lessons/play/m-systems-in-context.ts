import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-systems-in-context-facts",
    title: "Two facts, two equations",
    steps: [
      {
        do: "sort",
        say: "These stories hold **how many** and **how much**.",
        ask: "Which one is each fact?",
        bins: ["How many", "How much"],
        cards: [
          { text: "The truck sold 80 meals.", bin: 0, no: "80 counts the meals. It is not money." },
          {
            text: "It took in 570 dollars.",
            bin: 1,
            no: "570 is money, what the meals were worth.",
          },
          { text: "A test has 25 questions.", bin: 0, no: "25 counts the questions." },
          {
            text: "The test is worth 100 points.",
            bin: 1,
            no: "100 is what the questions are worth.",
          },
        ],
        why: "One equation for how many. One for how much. Never both in one.",
      },
      {
        do: "build",
        say: "How many: just add the meals.",
        text: "80 meals: $x$ tacos and $y$ bowls.",
        tiles: ["$x$", "$+$", "$y$", "$=$", "$80$", "$6x$", "$570$"],
        use: 5,
        also: [
          [2, 1, 0, 3, 4],
          [4, 3, 0, 1, 2],
          [4, 3, 2, 1, 0],
        ],
        at: { x: 50, y: 30 },
        no: "Prices do not belong here. This one only counts meals.",
        why: "Tacos plus bowls is all the meals.",
      },
      {
        do: "build",
        say: "How much: each item times **its price**.",
        text: "Tacos cost 6 dollars and bowls cost 9. The truck took in 570.",
        tiles: ["$6x$", "$+$", "$9y$", "$=$", "$570$", "$80$"],
        use: 5,
        also: [
          [2, 1, 0, 3, 4],
          [4, 3, 0, 1, 2],
          [4, 3, 2, 1, 0],
        ],
        at: { x: 50, y: 30 },
        no: "Money on both sides: what the tacos made, plus what the bowls made.",
        why: "$6x$ is the money from tacos, and $9y$ is the money from bowls.",
      },
    ],
  },
  {
    id: "m-systems-in-context-solve",
    title: "Solve it, or line it up",
    steps: [
      {
        do: "work",
        say: "How many **tacos**, $x$, did it sell?",
        text: "$x + y = 80$ and $6x + 9y = 570$",
        at: { x: 50, y: 30 },
        lines: [
          {
            say: "Six times the first one",
            show: "$6x + 6y = 480$",
            wrong: ["$6x + 6y = 80$"],
            no: ["The 80 has to be multiplied too."],
          },
          {
            say: "Subtract it from the second",
            show: "$3y = 90$",
            wrong: ["$15y = 1050$"],
            no: ["That is adding. The $6x$ terms cancel only when you subtract."],
          },
          { say: "Divide by 3", show: "$y = 30$" },
          {
            say: "Now the tacos",
            show: "$x = 50$",
            wrong: ["$x = 30$"],
            no: ["30 is $y$, the bowls. The question asks for tacos."],
          },
        ],
        why: "50 tacos and 30 bowls: 80 meals, and $300 + 270 = 570$ dollars.",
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
    ],
  },
];

export default parts;
