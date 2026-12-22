import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-parallel-and-perpendicular-lines-slopes",
    title: "Parallel keeps the slope. Perpendicular flips it and changes its sign",
    steps: [
      {
        do: "move",
        say: "**Parallel** lines have the same slope.",
        ask: "Tilt the gold line until it is parallel to the blue one.",
        scene: {
          kind: "line",
          x: [-5, 5],
          y: [-5, 5],
          from: [-1, 3],
          to: [2, 3],
          only: "m",
          draw: [{ line: [2, -2], label: "y = 2x − 2", tone: "blue" }],
        },
        no: "The blue line goes up 2 for each step right. Do the same from 3.",
        why: "Both have a slope of 2, so they never meet.",
      },
      {
        do: "move",
        say: "**Perpendicular** lines cross at a right angle.",
        ask: "Turn the gold line to a slope of $-\\frac{1}{2}$ and look at the corner.",
        scene: {
          kind: "line",
          x: [-5, 5],
          y: [-5, 5],
          from: [1, 2],
          to: [-0.5, 2],
          only: "m",
          run: 2,
          draw: [{ line: [2, -3], label: "y = 2x − 3", tone: "blue" }],
        },
        no: "Two steps to the right, it should be 1 lower.",
        why: "2 became $-\\frac{1}{2}$: turned upside down, and with the other sign.",
      },
      {
        do: "fill",
        say: "Do **both**: flip it, and change its sign.",
        text: "Perpendicular to a slope of $\\frac{2}{3}$ is a slope of []",
        tiles: ["$\\frac{3}{2}$", "$-\\frac{2}{3}$", "$-\\frac{3}{2}$"],
        right: 2,
        no: [
          "Flipped, but it still has the old sign.",
          "The sign changed, but it is not flipped.",
          null,
        ],
        why: "Check it: $\\frac{2}{3} \\cdot \\left(-\\frac{3}{2}\\right) = -1$. They always multiply to $-1$.",
      },
    ],
  },
  {
    id: "m-parallel-and-perpendicular-lines-point",
    title: "Slope, then point",
    steps: [
      {
        do: "work",
        say: "Find the old slope, turn it, then use the point.",
        text: "Perpendicular to $3x + 4y = 8$, through $(6, 2)$",
        lines: [
          {
            say: "The given line's slope",
            show: "$-\\frac{3}{4}$",
            wrong: ["$3$", "$\\frac{3}{4}$"],
            no: [
              "The slope shows only when $y$ is alone: $4y = -3x + 8$.",
              "$3x$ moves over as $-3x$, so the slope is negative.",
            ],
          },
          {
            say: "The new slope",
            show: "$\\frac{4}{3}$",
            wrong: ["$\\frac{3}{4}$", "$-\\frac{4}{3}$"],
            no: ["The sign changed. Flip it as well.", "It is flipped. Change its sign as well."],
          },
          {
            say: "Put in the point",
            show: "$y - 2 = \\frac{4}{3}(x - 6)$",
            wrong: ["$y - 6 = \\frac{4}{3}(x - 2)$"],
            no: ["In $(6, 2)$ the 6 is $x$ and the 2 is $y$."],
          },
          { say: "Solve for $y$", show: "$y = \\frac{4}{3}x - 6$" },
        ],
        why: "At $x = 6$ it gives $8 - 6 = 2$, so it does go through $(6, 2)$.",
      },
      {
        do: "choose",
        say: "Same slope and same crossing is not parallel. It is **the same line**.",
        ask: "Which one is parallel to $y = -3x + 5$?",
        options: ["$3x + y = 5$", "$y = -3x - 2$", "$y = 3x + 5$"],
        right: 1,
        no: [
          "Solve it for $y$: $y = -3x + 5$. That is the line itself.",
          null,
          "Its slope is 3, not $-3$.",
        ],
        why: "The same slope, and a different place to cross.",
      },
    ],
  },
];

export default parts;
