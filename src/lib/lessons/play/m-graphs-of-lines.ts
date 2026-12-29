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
        do: "choose",
        say: "A drawn line shows the **signs** of $m$ and $b$ at a glance.",
        ask: "This is the graph of $y = mx + b$. What is true?",
        figure: {
          kind: "plane",
          x: [-5, 5],
          y: [-5, 5],
          draw: [{ line: [-0.5, 3], tone: "blue" }],
        },
        options: [
          "$m$ and $b$ are positive",
          "$m$ is negative, $b$ is positive",
          "$m$ is positive, $b$ is negative",
        ],
        right: 1,
        no: [
          "Read from left to right. This line falls, so $m$ is not positive.",
          null,
          "The line falls, and it crosses the $y$-axis above 0.",
        ],
        why: "Falling means $m$ is negative. Crossing above 0 means $b$ is positive. In a story, the height at $x = 0$ is the starting amount: here, 3.",
      },
    ],
  },
  {
    id: "m-graphs-of-lines-shift",
    title: "Moving a line",
    steps: [
      {
        do: "move",
        say: "**Up** 4 means every $y$ gets 4 greater.",
        ask: "The dashed line is $y = x - 3$. Move the other line up 4 from there.",
        scene: {
          kind: "line",
          x: [-5, 5],
          y: [-5, 5],
          from: [1, -3],
          to: [1, 1],
          only: "b",
          draw: [{ line: [1, -3], tone: "ink", dashed: true }],
        },
        no: "The line crossed at $-3$. Where is 4 higher than $-3$?",
        why: "$y = x - 3 + 4$, so $y = x + 1$. The slope stayed the same.",
      },
      {
        do: "move",
        say: "**Right** 3 means $x$ becomes $x - 3$.",
        ask: "The dashed line is $y = 2x + 1$. Move the other line right 3 from there.",
        scene: {
          kind: "line",
          x: [-6, 6],
          y: [-7, 7],
          from: [2, 1],
          to: [2, -5],
          only: "b",
          draw: [
            { line: [2, 1], tone: "ink", dashed: true },
            { point: [3, 1], label: "(3, 1)", tone: "green" },
          ],
        },
        no: "The point $(0, 1)$ moves right 3, to $(3, 1)$. The new line passes through there.",
        why: "$y = 2(x - 3) + 1$, so $y = 2x - 5$. Check: $2(3) - 5 = 1$.",
      },
      {
        do: "work",
        say: "First move the line. Then answer the question about the **new** line.",
        text: "$y = -3x + 8$ is shifted down 2. Where does the new line cross the $x$-axis?",
        lines: [
          {
            say: "Move the line",
            show: "$y = -3x + 6$",
            wrong: ["$y = -3x + 10$", "$y = -5x + 8$"],
            no: [
              "Down 2 takes 2 away from every $y$.",
              "The slope stays. Only the height changes.",
            ],
          },
          {
            say: "Set $y$ to 0",
            show: "$0 = -3x + 6$",
            wrong: ["$y = -3(0) + 6$"],
            no: ["That is $x = 0$. It finds the crossing on the $y$-axis."],
          },
          {
            say: "Write the point",
            show: "$(2, 0)$",
            wrong: ["$(0, 2)$"],
            no: ["The 2 is $x$, so it comes first."],
          },
        ],
        why: "$3x = 6$ gives $x = 2$. Shift first, then find the crossing.",
      },
    ],
  },
];

export default parts;
