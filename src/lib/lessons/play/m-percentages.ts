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
        ask: "A price goes from 50 to 60 dollars. What is the percent change?",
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
            no: [
              "The second change is taken from a new price, so you cannot add these two percents.",
            ],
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
  {
    id: "m-percentages-part",
    title: "Percent of a number, and what percent",
    steps: [
      {
        do: "choose",
        say: "**What percent** means the part over the whole.",
        text: "A choir has 125 singers, and 45 of them are new.",
        ask: "What percent of the singers are new?",
        options: ["$45\\%$", "$36\\%$", "About $278\\%$"],
        right: 1,
        no: [
          "45 is a number of singers. Divide it by all 125.",
          null,
          "That is 125 over 45. The whole choir goes on the bottom.",
        ],
        why: "$\\frac{45}{125} = 0.36$, and that is 36%.",
      },
      {
        do: "work",
        say: "A percent **of a percent**: multiply, then multiply again.",
        text: "A school has 600 students. 45% of them play a sport, and 20% of those students play tennis. How many students play tennis?",
        lines: [
          {
            say: "45% of the school",
            show: "$0.45 \\cdot 600 = 270$",
            wrong: ["$0.65 \\cdot 600 = 390$"],
            no: ["Do not add the percents. The 20% is of the students who play a sport."],
          },
          {
            say: "20% of those 270",
            show: "$0.20 \\cdot 270 = 54$",
            wrong: ["$0.20 \\cdot 600 = 120$"],
            no: ["That is 20% of the whole school, not of the students who play a sport."],
          },
        ],
        why: "54 students. The second percent has its own whole: the 270.",
      },
    ],
  },
];

export default parts;
