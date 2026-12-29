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
    title: "Solve, then answer for the right group",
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
        say: "The last line of the story says which amount to give.",
        text: "The truck sold 50 tacos and 30 bowls. How many **more** tacos than bowls did it sell?",
        options: ["$50$", "$20$", "$80$"],
        right: 1,
        no: [
          "50 is all the tacos. The question asks how many more than the bowls.",
          null,
          "80 is all the meals together.",
        ],
        why: "$50 - 30 = 20$. The 50 is waiting among the choices, so read to the end.",
      },
      {
        do: "fill",
        say: "Some stories compare the two groups instead of adding them.",
        text: "There are 3 times as many adults, $a$, as children, $c$: $a =$ []",
        at: { a: 30, c: 10 },
        tiles: ["$\\frac{c}{3}$", "$c + 3$", "$3c$"],
        right: 2,
        no: [
          "With 30 children this gives 10 adults. There should be more adults.",
          "That is 3 more adults, not 3 times as many.",
          null,
        ],
        why: "Test with 10 children: $3 \\cdot 10 = 30$ adults. The 3 multiplies the smaller group.",
      },
    ],
  },
  {
    id: "m-systems-in-context-percent",
    title: "Mixtures: a percent of each amount",
    steps: [
      {
        do: "build",
        say: "In a mixture, the second equation counts only **one thing inside**. Here that is the juice.",
        text: "$x$ liters of a 20% juice drink and $y$ liters of a 50% juice drink make 30 liters of a 40% juice drink.",
        ask: "Build the equation for the juice.",
        tiles: ["$0.20x$", "$+$", "$0.50y$", "$=$", "$0.40(30)$", "$30$", "$0.40$"],
        use: 5,
        also: [
          [2, 1, 0, 3, 4],
          [4, 3, 0, 1, 2],
          [4, 3, 2, 1, 0],
        ],
        at: { x: 10, y: 20 },
        no: "Count only the juice: 20% of $x$, 50% of $y$, and 40% of all 30 liters.",
        why: "$0.40(30)$ is 12 liters of juice. The first equation counts all the liters: $x + y = 30$.",
      },
      {
        do: "work",
        say: "$x$ liters are 20% juice and $y$ liters are 50% juice. Solve for $y$.",
        text: "$x + y = 30$ and $0.20x + 0.50y = 12$",
        at: { x: 10, y: 20 },
        lines: [
          {
            say: "0.20 times the first one",
            show: "$0.20x + 0.20y = 6$",
            wrong: ["$0.20x + 0.20y = 30$"],
            no: ["The 30 has to be multiplied too."],
          },
          {
            say: "Subtract it from the second",
            show: "$0.30y = 6$",
            wrong: ["$0.70y = 18$"],
            no: ["That is adding. The $0.20x$ terms cancel only when you subtract."],
          },
          { say: "Divide by 0.30", show: "$y = 20$" },
        ],
        why: "20 liters of the 50% drink and 10 of the 20% drink: $10 + 2 = 12$ liters of juice.",
      },
    ],
  },
];

export default parts;
