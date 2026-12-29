import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-how-many-quadratic-discriminant",
    title: "The discriminant counts the solutions",
    steps: [
      {
        do: "move",
        say: "Each place where the curve meets the **$x$-axis** is one real solution.",
        ask: "Drag the vertex straight up until the curve meets the $x$-axis only once.",
        scene: { kind: "parabola", x: [-3, 7], y: [-6, 6], a: 1, from: [2, -4], to: [2, 0] },
        no: "Put the vertex on the $x$-axis, at $(2, 0)$.",
        why: "The vertex on the axis: one solution. Any higher: none. Any lower: two.",
      },
      {
        do: "fill",
        say: "The part of the quadratic formula under the root, $b^2 - 4ac$, is the **discriminant**.",
        text: "For $2x^2 - 5x + 4 = 0$, the discriminant is $(-5)^2 - 4(2)(4) =$ []",
        at: {},
        tiles: ["$-57$", "$57$", "$-7$"],
        right: 2,
        no: [
          "$(-5)^2$ is $-5$ times $-5$, which is $+25$.",
          "Subtract the 32. Do not add it.",
          null,
        ],
        why: "$25 - 32 = -7$. A negative number has no real square root.",
      },
      {
        do: "sort",
        say: "Only the sign of the discriminant matters.",
        ask: "Here is $b^2 - 4ac$. Does the equation have real solutions?",
        bins: ["Yes", "No"],
        cards: [
          { text: "$17$", bin: 0, no: "17 is above 0, so there are two solutions." },
          { text: "$-7$", bin: 1, no: "No real number squared is $-7$." },
          { text: "$0$", bin: 0, no: "The root of 0 is 0, so there is exactly one solution." },
          { text: "$-100$", bin: 1, no: "No real number squared is $-100$." },
        ],
        why: "Above 0: two real solutions. Exactly 0: one. Below 0: none.",
      },
    ],
  },
  {
    id: "m-how-many-quadratic-one",
    title: "One solution: discriminant equal to 0",
    steps: [
      {
        do: "choose",
        say: "The calculator can find $c$ for you. Type the discriminant, then $\\sim 0$.",
        text: "$4x^2 + 20x + c = 0$ has exactly one real solution.",
        ask: "Which line do you type?",
        options: [
          "$20^2 - 4 \\cdot 4 \\cdot c \\sim 0$",
          "$20 - 4 \\cdot 4 \\cdot c \\sim 0$",
          "$20^2 - 4 \\cdot 4 \\cdot c \\sim 1$",
        ],
        right: 0,
        no: [
          null,
          "The discriminant starts with $b$ **squared**.",
          "One solution means the discriminant is 0, not 1.",
        ],
        why: "The calculator shows $c = 25$. By hand: $400 - 16c = 0$.",
      },
      {
        do: "work",
        say: "Read $a$, $b$ and $c$ only when one side is **0**.",
        text: "$5x^2 + 20 = nx$ has exactly one real solution, and $n > 0$. What is $n$?",
        at: { x: 2, n: 20 },
        lines: [
          {
            say: "Make one side 0",
            show: "$5x^2 - nx + 20 = 0$",
            wrong: ["$5x^2 + nx + 20 = 0$"],
            no: ["Subtract $nx$ from both sides, so the middle term is $-nx$."],
          },
          {
            say: "Set the discriminant to 0",
            show: "$(-n)^2 - 4(5)(20) = 0$",
            wrong: ["$-n - 4(5)(20) = 0$"],
            no: ["The discriminant starts with $b$ squared: $(-n)^2$."],
          },
          { say: "Simplify", show: "$n^2 = 400$" },
          {
            say: "$n$ is positive",
            show: "$n = 20$",
            wrong: ["$n = 400$"],
            no: ["400 is $n^2$. Take the square root."],
          },
        ],
        why: "Check: $5x^2 - 20x + 20 = 5(x - 2)^2$, and only $x = 2$ makes that 0.",
      },
    ],
  },
  {
    id: "m-how-many-quadratic-integer",
    title: "Two solutions, or none: find the edge",
    steps: [
      {
        do: "move",
        say: "**Two** real solutions means the discriminant is **above 0**.",
        ask: "For $x^2 + 6x + c = 0$, that is $36 - 4c > 0$. Show every such $c$.",
        scene: {
          kind: "ray",
          range: [0, 14],
          from: 3,
          to: 9,
          dir: "left",
          open: true,
          letter: "c",
        },
        no: "$36 - 4c$ is exactly 0 at $c = 9$. Put the edge there.",
        why: "$c < 9$. At exactly 9 there is only one solution, so the circle is open.",
      },
      {
        do: "choose",
        say: "The calculator draws one **vertical line** for each real solution.",
        text: "Type $2x^2 - bx + 32 = 0$ and a slider for $b$ with step 1. From $b = 1$ to 15 there are no lines. At 16 there is one. At 17 there are two.",
        ask: "What is the greatest positive integer $b$ with **no** real solutions?",
        options: ["$15$", "$16$", "$17$"],
        right: 0,
        no: [
          null,
          "At 16 there is one line, so there is one real solution.",
          "At 17 there are two lines, so there are two real solutions.",
        ],
        why: "The discriminant agrees: $b^2 - 256 < 0$ when $b$ is below 16.",
      },
    ],
  },
  {
    id: "m-how-many-quadratic-system",
    title: "A line and a curve that meet once",
    steps: [
      {
        do: "choose",
        say: "For a horizontal line, compare its height with the **vertex**.",
        text: "$y = 18$ and $y = -3(x - 5)^2 + 15$",
        ask: "At how many points do the graphs meet?",
        options: ["None", "Exactly one", "Exactly two"],
        right: 0,
        no: [
          null,
          "Only the line $y = 15$ meets this curve once, at the vertex.",
          "The curve opens down from a height of 15. The line is above it.",
        ],
        why: "The greatest value on the curve is 15, so the curve never reaches 18.",
      },
      {
        do: "work",
        say: "Set the two sides equal. Then use the discriminant.",
        text: "$y = x^2 - 5x + 3$ and $y = x + c$ meet at exactly one point. What is $c$?",
        at: { x: 3, y: -3, c: -6 },
        lines: [
          { say: "Set them equal", show: "$x^2 - 5x + 3 = x + c$" },
          {
            say: "Make one side 0",
            show: "$x^2 - 6x + (3 - c) = 0$",
            wrong: ["$x^2 - 6x + (3 + c) = 0$", "$x^2 - 4x + (3 - c) = 0$"],
            no: ["Subtract $c$ from both sides.", "$-5x - x$ is $-6x$."],
          },
          {
            say: "Set the discriminant to 0",
            show: "$36 - 4(3 - c) = 0$",
            wrong: ["$36 - 4(3) - c = 0$"],
            no: ["The whole constant term is $3 - c$. Keep its parentheses."],
          },
          {
            say: "So $3 - c = 9$",
            show: "$c = -6$",
            wrong: ["$c = 6$"],
            no: ["$3 - 6$ is $-3$, not 9."],
          },
        ],
        why: "The line $y = x - 6$ touches the curve at $(3, -3)$.",
      },
    ],
  },
];

export default parts;
