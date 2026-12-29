import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-linear-inequalities-flip",
    title: "Divide by a negative, and the sign flips",
    steps: [
      {
        do: "fill",
        say: "It is true that $2 < 6$. Now multiply both sides by $-1$.",
        ask: "Which sign is true now?",
        text: "$-2$ [] $-6$",
        at: {},
        tiles: ["$<$", "$>$"],
        right: 1,
        no: ["$-6$ is further left, so it is the smaller one.", null],
        why: "Multiplying or dividing by a negative turns the sign around.",
      },
      {
        do: "work",
        say: "Solve it like an equation. Watch for that one move.",
        text: "$5 - 3x \\ge 11$",
        at: { x: -3 },
        lines: [
          {
            say: "Take 5 from both sides",
            show: "$-3x \\ge 6$",
            wrong: ["$-3x \\le 6$"],
            no: [
              "Subtracting never flips the sign. The sign flips only when you multiply or divide by a negative number.",
            ],
          },
          {
            say: "Divide by $-3$",
            show: "$x \\le -2$",
            wrong: ["$x \\ge -2$", "$x \\ge 2$"],
            no: [
              "You divided by a negative, so the sign has to flip.",
              "6 divided by $-3$ is $-2$, and the sign has to flip.",
            ],
          },
        ],
        why: "Try $x = -3$: $5 + 9 = 14$, and 14 is at least 11. It works.",
      },
      {
        do: "move",
        say: "$\\le$ and $\\ge$ **include** the edge, so the dot is filled.",
        ask: "Show $x \\le -2$.",
        scene: {
          kind: "ray",
          range: [-6, 6],
          from: 3,
          to: -2,
          dir: "left",
          open: false,
          letter: "x",
        },
        no: "Drag the dot to $-2$.",
        why: "Everything to the left of $-2$ works, and so does $-2$ itself.",
      },
    ],
  },
  {
    id: "m-linear-inequalities-test",
    title: "Solve, flip, test",
    steps: [
      {
        do: "sort",
        say: "In a graph, the sign tells you how the **edge** is drawn.",
        ask: "Is the edge dashed or solid?",
        bins: ["Dashed", "Solid"],
        cards: [
          { text: "$y < 2x + 1$", bin: 0, no: "$<$ leaves the edge out, so the edge is dashed." },
          {
            text: "$y \\ge -x + 4$",
            bin: 1,
            no: "$\\ge$ includes the edge, so the edge is solid.",
          },
          { text: "$x + y > 6$", bin: 0, no: "$>$ leaves the edge out, so the edge is dashed." },
          {
            text: "$3x - y \\le 2$",
            bin: 1,
            no: "$\\le$ includes the edge, so the edge is solid.",
          },
        ],
        why: "The line under $\\le$ and $\\ge$ says or equal to, and that includes the edge.",
      },
      {
        do: "choose",
        say: "With $y$ alone, $>$ shades above the line and $<$ shades below.",
        ask: "Which inequality does the graph show?",
        figure: {
          kind: "plane",
          x: [-4, 6],
          y: [-4, 6],
          draw: [{ shade: [-1, 3], side: "below", tone: "blue" }],
        },
        options: ["$y \\le -x + 3$", "$y \\ge -x + 3$", "$y < -x + 3$"],
        right: 0,
        no: [
          null,
          "Try $(0, 0)$, which is shaded: $0 \\ge 3$ is false.",
          "This sign needs a dashed edge. The edge here is solid.",
        ],
        why: "Test $(0, 0)$ in the shading: $0 \\le 3$ is true, and the edge is solid.",
      },
      {
        do: "choose",
        say: "A point is a solution only when it makes **both** true.",
        text: "$y > x - 2$ and $2x + y \\le 8$",
        figure: {
          kind: "plane",
          x: [-3, 7],
          y: [-3, 10],
          draw: [
            { shade: [1, -2], side: "above", strict: true, tone: "blue" },
            { shade: [-2, 8], side: "below", tone: "green" },
          ],
        },
        options: ["$(0, 9)$", "$(1, 3)$", "$(4, 2)$"],
        right: 1,
        no: [
          "The first one works, but $2(0) + 9 = 9$, and 9 is more than 8.",
          null,
          "$4 - 2$ is 2, and 2 is not more than 2. The dashed edge is left out.",
        ],
        why: "3 is more than $-1$, and $2 + 3 = 5$ is at most 8. Both are true.",
      },
      {
        do: "choose",
        say: "Each row of a table is a point. Test the rows one by one.",
        text: "$y > 4x - 3$",
        ask: "Which row is **not** a solution?",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "y"],
          rows: [
            ["0", "-2"],
            ["1", "2"],
            ["2", "5"],
          ],
        },
        options: ["$(0, -2)$", "$(1, 2)$", "$(2, 5)$"],
        right: 2,
        no: [
          "$4(0) - 3$ is $-3$, and $-2$ is greater than $-3$.",
          "$4(1) - 3$ is 1, and 2 is greater than 1.",
          null,
        ],
        why: "$4(2) - 3$ is 5, and 5 is not greater than 5. The point is on the dashed edge.",
      },
    ],
  },
];

export default parts;
