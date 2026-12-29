import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-linear-functions-in-out",
    title: "Inside the parentheses goes in. What it equals comes out",
    steps: [
      {
        do: "tap",
        say: "In $f(3) = 11$, one number goes **in** and one comes **out**.",
        ask: "Tap the one that goes in.",
        text: "$f($ {$3$} $)$ $=$ $11$",
        no: "What goes in sits inside the parentheses.",
        why: "In goes 3, out comes 11. On the graph that is the point $(3, 11)$.",
      },
      {
        do: "sort",
        say: "Where does the number sit?",
        ask: "Is 8 the input or the output?",
        bins: ["Input", "Output"],
        cards: [
          { text: "$f(8) = 3$", bin: 0, no: "The 8 is inside the parentheses, so it goes in." },
          { text: "$f(k) = 8$", bin: 1, no: "The 8 is what $f$ equals, so it comes out." },
          {
            text: "What is $g(8)$?",
            bin: 0,
            no: "The 8 is inside the parentheses, so it goes in.",
          },
          {
            text: "For what $x$ is $g(x) = 8$?",
            bin: 1,
            no: "The 8 is what $g$ equals, so it comes out.",
          },
        ],
        why: "Inside goes in. After the equals sign comes out.",
      },
    ],
  },
  {
    id: "m-linear-functions-which",
    title: "Input or output?",
    steps: [
      {
        do: "work",
        say: "An **input** goes in for every $x$. Keep it in parentheses.",
        text: "$g(x) = -3x + 10$. What is $g(-4)$?",
        at: {},
        lines: [
          {
            say: "Put $-4$ in for $x$",
            show: "$-3(-4) + 10$",
            wrong: ["$-3 - 4 + 10$"],
            no: ["The $-3$ multiplies $x$. Without parentheses it turned into a subtraction."],
          },
          {
            say: "Work it out",
            show: "$22$",
            wrong: ["$-2$"],
            no: ["$-3$ times $-4$ is $+12$."],
          },
        ],
        why: "In goes $-4$, out comes 22.",
      },
      {
        do: "work",
        say: "An **output** is what the whole rule equals. Solve for $x$.",
        text: "A ride of $d$ miles costs $F(d) = 2.5d + 4$. If $F(k) = 29$, what is $k$?",
        at: { k: 10 },
        lines: [
          {
            say: "Set it up",
            show: "$2.5k + 4 = 29$",
            wrong: ["$k = 2.5(29) + 4$"],
            no: ["29 is the fare, what comes out. It does not go in for $d$."],
          },
          {
            say: "Take 4 from both sides",
            show: "$2.5k = 25$",
            wrong: ["$2.5k = 33$"],
            no: ["The 4 is added, so subtract it."],
          },
          { say: "Divide by 2.5", show: "$k = 10$" },
        ],
        why: "A 10 mile ride costs 29 dollars.",
      },
      {
        do: "choose",
        say: "$y$ can stand where $f(x)$ stood. The question is the same.",
        text: "$y = -6x + 40$. What is $x$ when $y$ is 10?",
        at: { x: 5, y: 10 },
        options: ["$x = -20$", "$x = 5$", "$x = -5$"],
        right: 1,
        no: [
          "That is $y$ when $x$ is 10. Here the 10 is $y$, what comes out.",
          null,
          "$-6x = -30$. A minus divided by a minus is a plus.",
        ],
        why: "$-6x + 40 = 10$, so $-6x = -30$ and $x = 5$.",
      },
    ],
  },
  {
    id: "m-linear-functions-points",
    title: "f(x) is y, so every pair is a point",
    steps: [
      {
        do: "move",
        say: "On the graph, $f(x)$ is the **height**, $y$.",
        ask: "This is $f(x) = 2x - 3$. Drag the point to where $f(x) = 5$.",
        scene: {
          kind: "point",
          x: [-2, 7],
          y: [-5, 8],
          from: [1, -1],
          to: [[4, 5]],
          draw: [{ line: [2, -3], tone: "blue" }],
        },
        no: "Go up to the height 5 on the line. Which $x$ is below that spot?",
        why: "The point $(4, 5)$ says $f(4) = 5$: 4 goes in, 5 comes out.",
      },
      {
        do: "choose",
        say: "A point is on the graph when its $x$ gives its $y$.",
        ask: "Which point is on the graph of $y = 3x - 4$?",
        options: ["$(2, 6)$", "$(-4, 0)$", "$(2, 2)$"],
        right: 2,
        no: [
          "$3(2)$ is 6, but the rule also takes away 4.",
          "Put in $-4$ for $x$: $3(-4) - 4$ is $-16$, not 0.",
          null,
        ],
        why: "Put in 2 for $x$: $3(2) - 4 = 2$, and 2 is the $y$ of the point.",
      },
      {
        do: "fill",
        say: "Sometimes the input is an expression. **All** of the input goes in for $x$.",
        text: "If $f(x) = 4x + 1$, then $f(x + 3) =$ []",
        tiles: ["$4x + 1 + 3$", "$4(x + 3) + 1$", "$4x + 3 + 1$"],
        right: 1,
        no: [
          "That adds 3 to the output. Here the 3 is part of the input.",
          null,
          "The 4 multiplies all of $x + 3$, so the 3 needs the 4 too.",
        ],
        why: "$4(x + 3) + 1$ is $4x + 12 + 1$, which is $4x + 13$.",
      },
    ],
  },
];

export default parts;
