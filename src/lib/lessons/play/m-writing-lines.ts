import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-writing-lines-point",
    title: "A slope and one point give the whole line",
    steps: [
      {
        do: "move",
        say: "Only **one** line passes through two points.",
        ask: "Move the line until it passes through both.",
        scene: {
          kind: "line",
          x: [-3, 5],
          y: [-6, 8],
          from: [0, 2],
          to: [3, -2],
          draw: [
            { point: [1, 1], tone: "green" },
            { point: [3, 7], tone: "green" },
          ],
        },
        no: "One handle belongs on $(1, 1)$. From there the line goes up 3 for each step right.",
        why: "Slope 3, and the line crosses the $y$-axis at $-2$: $y = 3x - 2$.",
      },
      {
        do: "work",
        say: "A slope and a point? Put both into $y = mx + b$.",
        text: "Slope $3$, through $(4, 7)$",
        at: { x: 4, y: 7, b: -5 },
        lines: [
          {
            say: "The slope goes in for $m$",
            show: "$y = 3x + b$",
            wrong: ["$y = 3x + 7$"],
            no: ["The 7 is $y$ when $x$ is 4. $b$ is $y$ when $x$ is 0."],
          },
          {
            say: "The point goes in for $x$ and $y$",
            show: "$7 = 3(4) + b$",
            wrong: ["$4 = 3(7) + b$"],
            no: ["In $(4, 7)$ the 4 is $x$ and the 7 is $y$."],
          },
          {
            say: "Solve for $b$",
            show: "$b = -5$",
            wrong: ["$b = 19$"],
            no: ["$7 = 12 + b$. Take 12 away from 7."],
          },
          { say: "Write the line", show: "$y = 3x - 5$" },
        ],
        why: "Check with the point: $3(4) - 5 = 7$.",
      },
      {
        do: "fill",
        say: "There is a second way to write the same line, without $b$.",
        ask: "Slope 3, through $(4, 7)$: which tile finishes the equation?",
        text: "$y - 7 =$ []",
        at: { x: 5, y: 10 },
        tiles: ["$3(x - 4)$", "$3(x + 4)$", "$4(x - 3)$"],
        right: 0,
        no: [
          null,
          "Both coordinates of the point are subtracted: $y - 7$ and $x - 4$.",
          "The slope, 3, stands in front. The 4 belongs to $x$.",
        ],
        why: "Multiply out and add 7: $y = 3x - 12 + 7$, which is $y = 3x - 5$ again.",
      },
    ],
  },
  {
    id: "m-writing-lines-two",
    title: "Two points: slope first, then b",
    steps: [
      {
        do: "work",
        say: "$f(2) = 11$ and $f(6) = 23$ are two points on one line.",
        text: "$(2, 11)$ and $(6, 23)$",
        lines: [
          {
            say: "The slope",
            show: "$\\frac{23 - 11}{6 - 2} = 3$",
            wrong: ["$\\frac{6 - 2}{23 - 11} = \\frac{1}{3}$"],
            no: ["The change in $y$ goes on top."],
          },
          {
            say: "One point goes in",
            show: "$11 = 3(2) + b$",
            wrong: ["$2 = 3(11) + b$"],
            no: ["In $(2, 11)$ the 2 is $x$ and the 11 is $y$."],
          },
          {
            say: "Solve for $b$",
            show: "$b = 5$",
            wrong: ["$b = 11$", "$b = 17$"],
            no: ["11 is the value at $x = 2$, not at 0.", "Take 6 away from 11. Do not add 6."],
          },
          {
            say: "Write the function",
            show: "$f(x) = 3x + 5$",
            wrong: ["$f(x) = 5x + 3$"],
            no: ["The slope multiplies $x$. $b$ stands alone."],
          },
        ],
        why: "Check with the other point: $3(6) + 5 = 23$.",
      },
      {
        do: "choose",
        say: "Each row of a table is a point. Any two rows will do.",
        ask: "Which equation fits the table?",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "y"],
          rows: [
            ["1", "14"],
            ["3", "8"],
            ["5", "2"],
          ],
        },
        options: ["$y = -6x + 20$", "$y = -3x + 14$", "$y = -3x + 17$"],
        right: 2,
        no: [
          "$y$ falls 6 while $x$ goes up 2. That is 3 for each one.",
          "14 is the value at $x = 1$. At $x = 0$ the value is 3 higher.",
          null,
        ],
        why: "The slope is $\\frac{8 - 14}{3 - 1} = -3$, and $14 = -3(1) + b$ gives $b = 17$.",
      },
      {
        do: "build",
        say: "The calculator can find $m$ and $b$ from two points.",
        ask: "Put the moves in order.",
        tiles: [
          "Add a table",
          "Type both points",
          "Press Add Regression",
          "Pick Linear Regression",
          "Add a slider",
        ],
        use: 4,
        no: "First the table with its points. Then the fit. No slider is needed.",
        why: "The calculator shows $m$ and $b$ under the table. They go into $y = mx + b$.",
      },
    ],
  },
  {
    id: "m-writing-lines-missing",
    title: "From a graph, or with one number missing",
    steps: [
      {
        do: "choose",
        say: "On a graph, read the crossing on the $y$-axis. Then count to another point.",
        ask: "Which equation defines this line?",
        figure: {
          kind: "plane",
          x: [-3, 8],
          y: [-3, 7],
          draw: [
            { line: [-2 / 3, 4], tone: "blue" },
            { point: [0, 4], label: "(0, 4)", tone: "gold" },
            { point: [6, 0], label: "(6, 0)", tone: "green" },
          ],
        },
        options: [
          "$y = -\\frac{2}{3}x + 4$",
          "$y = -\\frac{3}{2}x + 4$",
          "$y = -\\frac{2}{3}x + 6$",
        ],
        right: 0,
        no: [
          null,
          "Down 4 and right 6: the 4 goes on top.",
          "6 is where the line crosses the $x$-axis. $b$ is on the $y$-axis.",
        ],
        why: "The line crosses at 4 and falls 4 for every 6 right: $-\\frac{4}{6} = -\\frac{2}{3}$.",
      },
      {
        do: "work",
        say: "A point on a line makes the equation **true**. Put the point in.",
        text: "$cx - 5y = 14$ passes through $(8, 2)$. What is $c$?",
        at: { x: 8, y: 2, c: 3 },
        lines: [
          {
            say: "Put in the point",
            show: "$8c - 5(2) = 14$",
            wrong: ["$2c - 5(8) = 14$"],
            no: ["In $(8, 2)$ the 8 is $x$ and the 2 is $y$."],
          },
          {
            say: "Add 10 to both sides",
            show: "$8c = 24$",
            wrong: ["$8c = 4$"],
            no: ["The 10 is subtracted on the left, so add 10."],
          },
          { say: "Divide by 8", show: "$c = 3$" },
        ],
        why: "The line is $3x - 5y = 14$, and $24 - 10$ is 14.",
      },
      {
        do: "fill",
        say: "Use the slope to walk from a known point to a missing one.",
        text: "Slope 4, through $(2, 5)$ and $(5, k)$: $k = 5 + 4 \\cdot$ [] $= 17$",
        at: { k: 17 },
        tiles: ["$5$", "$3$", "$2$"],
        right: 1,
        no: [
          "5 is where $x$ ends. How far is 5 from 2?",
          null,
          "2 is where $x$ begins. Count the steps from 2 to 5.",
        ],
        why: "$x$ goes 3 steps right, from 2 to 5. Each step adds 4, so $k = 5 + 12$.",
      },
    ],
  },
];

export default parts;
