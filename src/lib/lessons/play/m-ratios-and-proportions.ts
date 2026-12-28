import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-ratios-and-proportions-grow",
    title: "Ratios grow by multiplying",
    steps: [
      {
        do: "choose",
        say: "A recipe uses **3 cups of flour for 2 of sugar**.",
        ask: "You use 6 cups of sugar. How much flour?",
        options: ["7 cups", "9 cups", "4 cups"],
        right: 1,
        no: [
          "That adds 4 to both. Ratios multiply: the sugar tripled.",
          null,
          "That turns it around. There is always more flour than sugar.",
        ],
        why: "The sugar tripled, from 2 to 6. So the flour triples too, from 3 to 9.",
      },
      {
        do: "choose",
        say: "A ratio compares **part to part**. Add the parts to get the whole.",
        text: "4 juniors for every 3 seniors",
        ask: "What fraction of the class are juniors?",
        options: ["$\\frac{4}{3}$", "$\\frac{3}{4}$", "$\\frac{4}{7}$"],
        right: 2,
        no: [
          "That is juniors to seniors. It is more than the whole class!",
          "That is seniors to juniors.",
          null,
        ],
        why: "4 and 3 make 7 parts, and 4 of the 7 are juniors.",
      },
    ],
  },
  {
    id: "m-ratios-and-proportions-match",
    title: "Match the labels",
    steps: [
      {
        do: "fill",
        say: "The same thing goes **on top** on both sides.",
        ask: "3 cups of flour for 2 of sugar. Now there are 7 cups of sugar.",
        text: "$\\frac{\\text{flour}}{\\text{sugar}}$: $\\frac{3}{2} =$ []",
        tiles: ["$\\frac{x}{7}$", "$\\frac{7}{x}$"],
        right: 0,
        no: [null, "7 is sugar, and sugar is on the bottom."],
        why: "Flour over sugar on the left, flour over sugar on the right.",
      },
      {
        do: "work",
        say: "Cross multiply and solve.",
        text: "$\\frac{3}{2} = \\frac{x}{7}$",
        at: { x: 10.5 },
        lines: [
          {
            say: "Multiply across",
            show: "$2x = 21$",
            wrong: ["$3x = 14$", "$x + 2 = 3 + 7$"],
            no: ["$x$ goes with the 2, and the 3 goes with the 7.", "Multiply across. Do not add."],
          },
          {
            say: "Divide by 2",
            show: "$x = 10.5$",
            wrong: ["$x = 19$"],
            no: ["2 times $x$ is 21, so divide."],
          },
        ],
        why: "10.5 cups. More flour than sugar, as it should be.",
      },
      {
        do: "work",
        say: "A **map scale** is a ratio too: inches on the map over real miles.",
        text: "On a map, 2 inches stand for 25 miles. Two towns are 7 inches apart on the map. How many miles apart are the towns?",
        at: { x: 87.5 },
        lines: [
          {
            say: "Map inches on top, miles below",
            show: "$\\frac{2}{25} = \\frac{7}{x}$",
            wrong: ["$\\frac{2}{25} = \\frac{x}{7}$"],
            no: ["The 7 is inches on the map, so the 7 goes on top."],
          },
          { say: "Multiply across", show: "$2x = 175$" },
          {
            say: "Divide by 2",
            show: "$x = 87.5$",
            wrong: ["$x = 30$"],
            no: ["That adds 5 to both numbers. Ratios grow by multiplying."],
          },
        ],
        why: "7 inches is 3.5 times 2 inches, and 87.5 miles is 3.5 times 25 miles.",
      },
      {
        do: "work",
        say: "Know the total? Find what **one part** is worth.",
        text: "35 students, 4 juniors for every 3 seniors. How many juniors?",
        lines: [
          {
            say: "Count the parts",
            show: "$4 + 3 = 7$",
            wrong: ["$4 \\cdot 3 = 12$"],
            no: ["Juniors and seniors together: add the parts."],
          },
          {
            say: "One part",
            show: "$35 \\div 7 = 5$",
            wrong: ["$35 \\div 4 = 8.75$"],
            no: ["The 35 students are split into all 7 parts."],
          },
          {
            say: "The juniors",
            show: "$4 \\cdot 5 = 20$",
            wrong: ["$3 \\cdot 5 = 15$"],
            no: ["Those are the seniors."],
          },
        ],
        why: "20 juniors and 15 seniors make 35.",
      },
    ],
  },
];

export default parts;
