import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-percentages-of",
    title: "A percent is always of something",
    steps: [
      {
        do: "move",
        say: "35% of 80. The whole bar is 80.",
        ask: "Fill it to 35%.",
        scene: { kind: "bar", of: 80, from: 10, to: 35, step: 5 },
        no: "Drag the edge until it reads 35%.",
        why: "35 of every 100 parts. Of 80, that is $0.35 \\cdot 80 = 28$.",
      },
      {
        do: "choose",
        say: "A change is measured against **where it started**.",
        ask: "A price goes from 50 to 60 dollars. What is the change?",
        options: ["$10\\%$", "$20\\%$", "About $17\\%$"],
        right: 1,
        no: [
          "It went up 10 dollars. How much is that out of 50?",
          null,
          "That is 10 out of 60. The change starts from the 50.",
        ],
        why: "10 out of 50 is $\\frac{10}{50} = 20\\%$.",
      },
    ],
  },
  {
    id: "m-percentages-multipliers",
    title: "Use multipliers",
    steps: [
      {
        do: "sort",
        say: "Every percent change is **one multiplication**.",
        ask: "Up, or down?",
        bins: ["Up", "Down"],
        cards: [
          { text: "times $1.2$", bin: 0, no: "1.2 is all of it plus 20% more." },
          { text: "times $0.75$", bin: 1, no: "0.75 keeps only 75%, so 25% is gone." },
          { text: "times $1.04$", bin: 0, no: "1.04 is all of it plus 4% more." },
          { text: "times $0.9$", bin: 1, no: "0.9 keeps 90%, so 10% is gone." },
        ],
        why: "Up 20% is $1.2$. Down 25% is $0.75$.",
      },
      {
        do: "work",
        say: "Two changes in a row: multiply the multipliers.",
        text: "80 dollars. Up 20%, then down 25%.",
        lines: [
          {
            say: "The two multipliers",
            show: "$1.2 \\cdot 0.75 = 0.9$",
            wrong: ["$20 - 25 = -5$"],
            no: ["The second change is taken from a new price, so percents never add."],
          },
          {
            say: "Times the start",
            show: "$80 \\cdot 0.9 = 72$",
            wrong: ["$80 \\cdot 0.95 = 76$"],
            no: ["That is down 5%, from adding the percents."],
          },
        ],
        why: "72 dollars. It is down 10%, not 5%.",
      },
      {
        do: "work",
        say: "Going **back** to the old price? Divide.",
        text: "After 15% off, a bike costs 340 dollars. What was it before?",
        at: { p: 400 },
        lines: [
          {
            say: "What 15% off keeps",
            show: "$0.85p = 340$",
            wrong: ["$0.15p = 340$", "$p = 340 \\cdot 1.15$"],
            no: [
              "340 is what is left, 85% of the old price.",
              "The 15% came off the old price, not off 340.",
            ],
          },
          {
            say: "Divide by 0.85",
            show: "$p = 400$",
            wrong: ["$p = 289$"],
            no: ["That is 340 times 0.85. Going back means dividing."],
          },
        ],
        why: "15% of 400 is 60, and $400 - 60 = 340$.",
      },
    ],
  },
];

export default parts;
