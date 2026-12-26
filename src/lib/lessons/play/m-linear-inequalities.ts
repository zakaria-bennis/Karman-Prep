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
            no: ["Subtracting never flips the sign. Only a negative times or divided by does."],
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
        say: "Words turn into signs.",
        ask: "Which sign is it?",
        bins: ["$\\ge$", "$\\le$"],
        cards: [
          { text: "at least 18", bin: 0, no: "At least 18 means 18 or more." },
          { text: "at most 40", bin: 1, no: "At most 40 means 40 or less." },
          { text: "no more than 9", bin: 1, no: "No more than 9 means 9 or less." },
          { text: "a minimum of 5", bin: 0, no: "A minimum of 5 means 5 or more." },
        ],
        why: "Say it with a number: at least 18 lets 20 in, so it is $\\ge$.",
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
    ],
  },
];

export default parts;
