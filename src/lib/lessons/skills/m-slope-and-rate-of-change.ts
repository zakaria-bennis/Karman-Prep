import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-slope-and-rate-of-change",
  spot: "Two points, a table, or a story where something changes at a constant rate, and words like slope, rate, per or each.",
  rules: ["$m = \\frac{y_2 - y_1}{x_2 - x_1}$", "Falling line: $m < 0$", "Units: $y$ per $x$"],
  figure: {
    kind: "plane",
    x: [-1, 6],
    y: [-1, 10],
    draw: [
      { line: [2, 0], label: "slope 2", tone: "blue" },
      { segment: [1, 2, 4, 2], label: "run 3", tone: "warm" },
      { segment: [4, 2, 4, 8], label: "rise 6", tone: "green" },
      { point: [1, 2], label: "(1, 2)", tone: "ink" },
      { point: [4, 8], label: "(4, 8)", tone: "ink" },
    ],
  },
  strategy: {
    name: "Change over change",
    steps: [
      "Pick two points, or two rows of the table.",
      "Subtract in the same order: $y_2 - y_1$ on top, $x_2 - x_1$ on the bottom.",
      "Divide, and keep the sign.",
      "Say it in context: $y$ units per one $x$ unit.",
    ],
  },
  tries: [
    {
      text: "A line passes through $(-1, 8)$ and $(3, -2)$. What is its slope?",
      choices: ["$-\\frac{2}{5}$", "$\\frac{5}{2}$", "$-\\frac{5}{2}$", "$\\frac{2}{5}$"],
      right: 2,
      why: "Change in $y$: $-2 - 8 = -10$. Change in $x$, in the same order: $3 - (-1) = 4$. So the slope is $\\frac{-10}{4} = -\\frac{5}{2}$. $-\\frac{2}{5}$ is the **Upside-down slope** trap.",
      twin: {
        text: "A line passes through $(-4, -1)$ and $(2, 3)$. What is its slope?",
        choices: ["$\\frac{2}{3}$", "$\\frac{3}{2}$", "$-\\frac{2}{3}$", "$-\\frac{3}{2}$"],
        right: 0,
        why: "Change in $y$: $3 - (-1) = 4$. Change in $x$, in the same order: $2 - (-4) = 6$. So the slope is $\\frac{4}{6} = \\frac{2}{3}$. $\\frac{3}{2}$ is the **Upside-down slope** trap.",
      },
    },
    {
      text: "After 1 hour, the water in a tank is 50 centimeters deep. After 5 hours, it is 34 centimeters deep. The depth changes at a constant rate. What is the rate of change of the depth, in centimeters per hour?",
      choices: ["$4$", "$-\\frac{1}{4}$", "$-16$", "$-4$"],
      right: 3,
      why: "The readings are the points $(1, 50)$ and $(5, 34)$. The changes are $34 - 50 = -16$ and $5 - 1 = 4$, so the rate is $\\frac{-16}{4} = -4$: the depth drops 4 centimeters each hour. 4 is the **Lost the sign** trap.",
      twin: {
        text: "After 3 days, a plant is 14 centimeters tall. After 8 days, it is 24 centimeters tall. The height changes at a constant rate. What is the rate of change of the height, in centimeters per day?",
        choices: ["$-2$", "$2$", "$\\frac{1}{2}$", "$10$"],
        right: 1,
        why: "The readings are the points $(3, 14)$ and $(8, 24)$. The changes are $24 - 14 = 10$ and $8 - 3 = 5$, so the rate is $\\frac{10}{5} = 2$: the plant grows 2 centimeters each day. $\\frac{1}{2}$ is the **Upside-down slope** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Upside-down slope",
      text: "The change in $y$ goes on top. Putting the change in $x$ on top gives $\\frac{1}{3}$ where the slope is 3, and that wrong answer is usually a choice.",
    },
    {
      name: "Lost the sign",
      text: "If the amount shrinks, the slope is negative. Keep the minus sign, or say drops instead of rises.",
    },
    {
      name: "Mixed order",
      text: "If you subtract second minus first on top, do second minus first on the bottom too. Mixing the orders flips the sign.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Fit the line",
    steps: [
      "With two points, type the slope as one fraction, with parentheses on top and bottom.",
      "With a table, add a table and type the $x$-values in $x_1$ and the $y$-values in $y_1$.",
      "On a new line, type y1 ~ mx1 + b. Read $m$, the slope, and $b$, the start, under the line.",
    ],
    type: ["(22-34)/(6-2)", "y1~mx1+b"],
    note: "With two clean points, one line of arithmetic by hand is faster. The fit helps when a table has three or more rows or messy decimals.",
  },
  quiz: [
    {
      text: "A phone's battery is at 92% at 1 p.m. and at 64% at 5 p.m. The charge drops at a constant rate. What is the rate of change of the charge, in percent per hour?",
      choices: ["$-28$", "$-7$", "$-\\frac{1}{7}$", "$7$"],
      right: 1,
      why: "Change over change: $\\frac{64 - 92}{5 - 1} = \\frac{-28}{4} = -7$. The battery loses 7 percent each hour, so the rate is $-7$. The tempting 7 is the **Lost the sign** trap: the charge goes down. $-\\frac{1}{7}$ is the Upside-down slope, hours over percent. $-28$ is the change in charge, not yet divided by the 4 hours.",
      subject: "math",
    },
    {
      text: "A plant is 10.5 centimeters tall in week 3 and 16.5 centimeters tall in week 7. It grows at a constant rate. To find how fast it grows, what should you do first?",
      choices: [
        "Find both changes, in the same order: $16.5 - 10.5$ and $7 - 3$.",
        "Divide the last height by the last week: $\\frac{16.5}{7}$.",
        "Find both changes, then put the weeks on top: $\\frac{7 - 3}{16.5 - 10.5}$.",
        "Subtract the first week from the first height: $10.5 - 3$.",
      ],
      right: 0,
      why: "A rate compares two changes, so find the change in height and the change in weeks: 6 centimeters over 4 weeks, or 1.5 centimeters per week. Putting the weeks on top is the Upside-down slope, weeks per centimeter. Dividing 16.5 by 7 would work only if the plant were 0 centimeters in week 0. $10.5 - 3$ mixes centimeters with weeks.",
      subject: "math",
    },
    {
      text: "Sam finds the slope of the line through $(1, 6)$ and $(5, -2)$: $\\frac{-2 - 6}{1 - 5} = \\frac{-8}{-4} = 2$. What went wrong?",
      choices: [
        "Nothing went wrong; the slope is 2.",
        "He put the change in $x$ on top and the change in $y$ on the bottom.",
        "He should have added the coordinates instead of subtracting them.",
        "He subtracted the $x$-values in the opposite order from the $y$-values.",
      ],
      right: 3,
      why: "This is the **Mixed order** trap. On top he did second minus first, $-2 - 6 = -8$. On the bottom he did first minus second, $1 - 5 = -4$. In the same order, the slope is $\\frac{-8}{4} = -2$, a line that falls. His change in $y$ is on top, so it is not the Upside-down slope. Slope uses differences, never sums, and 2 is not right.",
      subject: "math",
    },
    {
      text: "A taxi ride of $m$ miles costs $C = 2.5m + 3$ dollars. What does 2.5 mean in this equation?",
      choices: [
        "The cost, in dollars, before any miles are driven",
        "The cost, in dollars, of a 1-mile ride",
        "The extra cost, in dollars, for each mile",
        "The number of miles you can ride for 1 dollar",
      ],
      right: 2,
      why: "The slope is the change in output for each one unit of input. Each extra mile adds 2.5 dollars, so 2.5 is the cost per mile. The cost before any miles is the start, 3 dollars. A 1-mile ride costs $2.5 + 3 = 5.5$ dollars, not 2.5. Miles per dollar is the Upside-down slope, $\\frac{1}{2.5} = 0.4$.",
      subject: "math",
    },
    {
      text: "An oven cools at a constant rate. At 4 minutes it is 380 degrees, at 10 minutes it is 314 degrees, and at 18 minutes it is 226 degrees. What was the oven's temperature at 0 minutes?",
      choices: ["$336$", "$380$", "$424$", "$446$"],
      right: 2,
      why: "Find the rate first: $\\frac{314 - 380}{10 - 4} = \\frac{-66}{6} = -11$ degrees per minute. Going back 4 minutes from 380 adds $4 \\cdot 11 = 44$ degrees, so the answer is 424. The tempting 336 is the **Lost the sign** trap: it subtracts 44, as if the oven were warming up. 380 is the reading at 4 minutes, not 0. 446 adds the whole 66-degree drop instead of 4 minutes of it.",
      subject: "math",
    },
  ],
};

export default lesson;
