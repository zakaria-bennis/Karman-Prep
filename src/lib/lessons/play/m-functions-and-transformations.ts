import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-functions-and-transformations-inside",
    title: "Inside out",
    steps: [
      {
        do: "tap",
        say: "In $f(g(2))$, work from the **inside** out.",
        ask: "Tap what you find first.",
        text: "$f$ / {$(g(2))$}",
        no: "$f$ has to wait. It does not know its input yet.",
        why: "Find $g(2)$ first. Whatever comes out goes into $f$.",
      },
      {
        do: "work",
        say: "What comes out of one goes into the next.",
        text: "$f(x) = x^2 - 3$ and $g(x) = 2x + 1$. What is $f(g(2))$?",
        lines: [
          {
            say: "The inside, $g(2)$",
            show: "$2(2) + 1 = 5$",
            wrong: ["$2^2 - 3 = 1$"],
            no: ["That is $f(2)$. The inside function is $g$."],
          },
          {
            say: "Now 5 goes into $f$",
            show: "$5^2 - 3 = 22$",
            wrong: ["$2(5) + 1 = 11$"],
            no: ["That is $g(5)$. Now it is $f$'s turn."],
          },
        ],
        why: "2 goes into $g$, 5 comes out. 5 goes into $f$, 22 comes out.",
      },
      {
        do: "fill",
        say: "Keep a negative input in its parentheses.",
        text: "If $f(x) = x^2$, then $f(-3) =$ []",
        tiles: ["$-9$", "$9$", "$-6$"],
        right: 1,
        no: [
          "$(-3)^2$ is $-3$ times $-3$, and that is positive.",
          null,
          "Squared means times itself, not times 2.",
        ],
        why: "$(-3)(-3) = 9$.",
      },
    ],
  },
  {
    id: "m-functions-and-transformations-shift",
    title: "Outside moves it up or down. Inside moves it sideways, the other way",
    steps: [
      {
        do: "move",
        say: "**Outside** the parentheses, the sign means what it says.",
        ask: "This is $y = x^2$. Move it to $y = x^2 + 3$.",
        scene: { kind: "parabola", x: [-6, 6], y: [-3, 9], a: 1, from: [0, 0], to: [0, 3] },
        no: "Plus 3 on the outside lifts every point by 3.",
        why: "Every $y$ got 3 bigger, so the whole graph went up 3.",
      },
      {
        do: "move",
        say: "**Inside**, it goes the opposite way.",
        ask: "Move $y = x^2$ to $y = (x - 3)^2$.",
        scene: { kind: "parabola", x: [-6, 6], y: [-3, 9], a: 1, from: [0, 0], to: [3, 0] },
        no: "It turns where $x - 3$ is 0. Which $x$ is that?",
        why: "Minus 3 inside moves it **right** 3: at $x = 3$ the inside is 0.",
      },
      {
        do: "choose",
        say: "Now both.",
        text: "The vertex of $y = f(x)$ is $(1, 4)$. Where is the vertex of $y = f(x - 3) - 2$?",
        options: ["$(4, 2)$", "$(-2, 2)$", "$(4, 6)$"],
        right: 0,
        no: [
          null,
          "Minus 3 inside moves it right, not left.",
          "Minus 2 outside moves it down, not up.",
        ],
        why: "Right 3 and down 2, from $(1, 4)$ to $(4, 2)$.",
      },
    ],
  },
];

export default parts;
