import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-graphs-of-lines-mb",
    title: "In y = mx + b, b is the crossing and m is the slope",
    steps: [
      {
        do: "move",
        say: "The number alone is where the line **crosses the $y$-axis**.",
        ask: "Slide the line to $y = x + 3$.",
        scene: { kind: "line", x: [-5, 5], y: [-5, 5], from: [1, -2], to: [1, 3], only: "b" },
        no: "The number alone is 3. Slide it until it crosses at 3.",
        why: "It crosses at 3, and the slope never changed.",
      },
      {
        do: "move",
        say: "Now both at once.",
        ask: "Draw $y = -2x + 4$.",
        scene: { kind: "line", x: [-5, 5], y: [-5, 5], from: [0, 1], to: [-2, 4] },
        no: "Start with the crossing, at 4. Then one step right, 2 lower.",
        why: "Crosses at 4, then falls 2 for each step right.",
      },
    ],
  },
  {
    id: "m-graphs-of-lines-form",
    title: "Name the form first",
    steps: [
      {
        do: "work",
        say: "On the $x$-axis, $y$ is **0**.",
        text: "Where does $5x - 2y = 20$ cross the $x$-axis?",
        lines: [
          {
            say: "Put in a 0",
            show: "$5x - 2(0) = 20$",
            wrong: ["$5(0) - 2y = 20$"],
            no: ["That is $x = 0$. It finds the crossing on the $y$-axis."],
          },
          {
            say: "Solve for $x$",
            show: "$x = 4$",
            wrong: ["$x = 100$"],
            no: ["Divide 20 by 5."],
          },
          {
            say: "Write the point",
            show: "$(4, 0)$",
            wrong: ["$(0, 4)$"],
            no: ["The 4 is $x$, so it comes first."],
          },
        ],
        why: "Crossing the $x$-axis means $y = 0$. Crossing the $y$-axis means $x = 0$.",
      },
      {
        do: "fill",
        say: "The slope shows only once **$y$ is alone**.",
        text: "$2x + 5y = 10$ is the same as $y =$ [] $x + 2$",
        at: { x: 5, y: 0 },
        tiles: ["$2$", "$-\\frac{2}{5}$", "$-2$"],
        right: 1,
        no: [
          "The 2 is the slope only when $y$ stands alone. Move $2x$ over, then divide by 5.",
          null,
          "Almost. The whole line still has to be divided by 5.",
        ],
        why: "$5y = -2x + 10$. Divide by 5, and the slope is $-\\frac{2}{5}$.",
      },
      {
        do: "work",
        say: "A slope and a point are enough for the whole line.",
        text: "Slope $-2$, through $(3, 1)$",
        at: { x: 3, y: 1 },
        lines: [
          {
            say: "Put them in",
            show: "$y - 1 = -2(x - 3)$",
            wrong: ["$y + 1 = -2(x + 3)$", "$y - 3 = -2(x - 1)$"],
            no: [
              "The point gets subtracted: $y - 1$ and $x - 3$.",
              "The 1 goes with $y$, and the 3 goes with $x$.",
            ],
          },
          {
            say: "Multiply it out",
            show: "$y - 1 = -2x + 6$",
            wrong: ["$y - 1 = -2x - 6$"],
            no: ["$-2$ times $-3$ is $+6$."],
          },
          { say: "Add 1 to both sides", show: "$y = -2x + 7$" },
        ],
        why: "Check it with the point: $-2(3) + 7 = 1$.",
      },
    ],
  },
];

export default parts;
