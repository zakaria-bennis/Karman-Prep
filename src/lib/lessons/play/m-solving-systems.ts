import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-solving-systems-cross",
    title: "The solution is where the two lines cross",
    steps: [
      {
        do: "move",
        say: "The solution is **one point** that sits on both lines.",
        ask: "Drag the point there.",
        scene: {
          kind: "point",
          x: [-1, 7],
          y: [-1, 9],
          from: [1, 2],
          to: [[3, 4]],
          draw: [
            { line: [-1.5, 8.5], tone: "blue" },
            { line: [1.25, 0.25], tone: "green" },
          ],
        },
        no: "Find the one place where the two lines meet.",
        why: "$(3, 4)$ is on both lines, so $x = 3$ and $y = 4$ work in both equations.",
      },
      {
        do: "choose",
        say: "If two terms are opposites, **adding** makes them disappear.",
        ask: "Which one can you add as it is?",
        options: [
          "$4x - 3y = 5$ and $2x + 3y = 13$",
          "$3x + 2y = 8$ and $x + 2y = 4$",
          "$2x + 5y = 1$ and $3x - 4y = 13$",
        ],
        right: 0,
        no: [
          null,
          "$2y$ and $2y$ have the same sign. Adding gives $4y$.",
          "$5y$ and $-4y$ do not cancel.",
        ],
        why: "$-3y$ and $+3y$ make 0. What is left is $6x = 18$.",
      },
    ],
  },
  {
    id: "m-solving-systems-cancel",
    title: "Cancel one letter",
    steps: [
      {
        do: "fill",
        say: "No match yet? Multiply the **whole** equation.",
        text: "Double $x + 2y = 7$ and you get $2x + 4y =$ []",
        at: { x: 3, y: 2 },
        tiles: ["$7$", "$14$", "$9$"],
        right: 1,
        no: [
          "The 7 has to be doubled too. Every term, on both sides.",
          null,
          "Double it: times 2, not plus 2.",
        ],
        why: "All three terms doubled, so it is still the same line.",
      },
      {
        do: "work",
        say: "Make a match, add, then plug back in.",
        text: "$3x + 2y = 17$ and $5x - 4y = -1$. What is $x + y$?",
        at: { x: 3, y: 4 },
        lines: [
          {
            say: "Double the first one",
            show: "$6x + 4y = 34$",
            wrong: ["$6x + 4y = 17$"],
            no: ["The 17 has to be doubled as well."],
          },
          {
            say: "Add the second one",
            show: "$11x = 33$",
            wrong: ["$11x = 35$", "$11x + 8y = 33$"],
            no: ["$34 + (-1)$ is 33.", "$4y$ and $-4y$ cancel."],
          },
          { say: "Divide by 11", show: "$x = 3$" },
          {
            say: "Put 3 into $3x + 2y = 17$",
            show: "$y = 4$",
            wrong: ["$y = 7$"],
            no: ["$9 + 2y = 17$, so $2y$ is 8."],
          },
          {
            say: "Answer what it asks",
            show: "$x + y = 7$",
            wrong: ["$x + y = 3$"],
            no: ["3 is only $x$. The question asks for $x + y$."],
          },
        ],
        why: "The value of $x$ alone is often among the choices. Read to the end.",
      },
      {
        do: "work",
        say: "The same letter alone in both? **Add** the two equations when the other letter cancels.",
        text: "$y = x + 5$ and $y = -x + 17$. What is $2y$?",
        at: { x: 6, y: 11 },
        lines: [
          {
            say: "Add the left sides and the right sides",
            show: "$2y = 22$",
            wrong: ["$2y = 12$"],
            no: ["That subtracts 5 from 17. Add them."],
          },
        ],
        why: "$x$ and $-x$ cancel. The question asks for $2y$, so stop there.",
      },
      {
        do: "fill",
        say: "One letter already alone? **Put it into** the other equation.",
        text: "With $y = 2x - 1$, the equation $3x + 2y = 33$ becomes $3x + 2$ [] $= 33$",
        at: { x: 5, y: 9 },
        tiles: ["$(2x - 1)$", "$\\cdot 2x - 1$", "$(2x + 1)$"],
        right: 0,
        no: [
          null,
          "Without parentheses the 2 misses the $-1$.",
          "It says $2x - 1$. Copy the sign as well.",
        ],
        why: "All of $2x - 1$ goes in for $y$. Then only $x$ is left: $x = 5$.",
      },
    ],
  },
];

export default parts;
