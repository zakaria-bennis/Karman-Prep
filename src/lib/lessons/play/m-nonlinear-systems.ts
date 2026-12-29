import type { Part } from "../steps";

const line: [number, number] = [1, 1];

const parts: Part[] = [
  {
    id: "m-nonlinear-systems-meet",
    title: "A line can meet a curve twice, once, or never",
    steps: [
      {
        do: "move",
        say: "Each point where the line meets the curve is a solution.",
        ask: "Drag the point to the one where $x$ is **positive**.",
        scene: {
          kind: "point",
          x: [-4, 6],
          y: [-5, 7],
          from: [1, 5],
          to: [[4, 5]],
          draw: [
            { parabola: [1, 1, -4], tone: "blue" },
            { line, tone: "green" },
          ],
        },
        no: "They meet twice. You want the one on the right.",
        why: "$(4, 5)$ is on both, and so is $(-1, 0)$. Two solutions.",
      },
      {
        do: "move",
        say: "Slide the line down until it only **just touches** the curve.",
        scene: {
          kind: "line",
          x: [-5, 5],
          y: [-5, 7],
          from: [0, 3],
          to: [0, -2],
          only: "b",
          draw: [{ parabola: [1, 0, -2], tone: "blue" }],
        },
        no: "The curve turns at $-2$. Put the line right there.",
        why: "One point is one solution. Any lower, and there is none.",
      },
    ],
  },
  {
    id: "m-nonlinear-systems-solve",
    title: "Substitute and solve",
    steps: [
      {
        do: "work",
        say: "Both equal $y$, so set them **equal to each other**.",
        text: "$y = x^2 - 2x - 3$ and $y = x + 1$. If $x > 0$, what is $y$?",
        at: { x: 4, y: 5 },
        lines: [
          { say: "Set them equal", show: "$x^2 - 2x - 3 = x + 1$" },
          {
            say: "Move it all to one side",
            show: "$x^2 - 3x - 4 = 0$",
            wrong: ["$x^2 - x - 2 = 0$", "$x^2 - 3x - 2 = 0$"],
            no: ["Subtract $x$ and subtract 1 on both sides.", "$-3 - 1$ is $-4$."],
          },
          {
            say: "Factor, and keep the positive one",
            show: "$x = 4$",
            wrong: ["$x = 1$"],
            no: ["$(x - 4)(x + 1) = 0$. The second factor gives $-1$, not 1."],
          },
          {
            say: "Answer what it asks",
            show: "$y = 5$",
            wrong: ["$y = 4$"],
            no: ["4 is $x$. Put it into the line: $4 + 1$."],
          },
        ],
        why: "$y = 4 + 1 = 5$, the point you found on the graph.",
      },
      {
        do: "fill",
        say: "With a circle, square **all** of what goes in.",
        text: "$x^2 + y^2 = 25$ with $y = x + 1$ becomes $x^2 + x^2$ [] $+\\,1 = 25$",
        at: { x: 3, y: 4 },
        tiles: ["$+\\,2x$", "$+\\,x$", "$+\\,0$"],
        right: 0,
        no: [
          null,
          "$(x + 1)(x + 1)$ has two middle terms, $x$ and $x$.",
          "$(x + 1)^2$ is not $x^2 + 1$. The middle is missing.",
        ],
        why: "$(x + 1)^2 = x^2 + 2x + 1$. That leads to $x = 3$ or $x = -4$, the points $(3, 4)$ and $(-4, -3)$.",
      },
    ],
  },
];

export default parts;
