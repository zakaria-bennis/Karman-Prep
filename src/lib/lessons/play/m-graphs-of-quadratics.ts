import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-graphs-of-quadratics-vertex",
    title: "Vertex form shows the turning point",
    steps: [
      {
        do: "move",
        say: "In $y = (x - h)^2 + k$, the vertex is $(h, k)$.",
        ask: "Drag it to make $y = (x - 2)^2 - 3$.",
        scene: { kind: "parabola", x: [-6, 6], y: [-6, 8], a: 1, from: [0, 0], to: [2, -3] },
        no: "The vertex is $(2, -3)$: 2 to the right and 3 down.",
        why: "Minus 2 inside, and it sits at $+2$. The $-3$ outside is just what it says.",
      },
      {
        do: "move",
        say: "Inside the parentheses, the sign **turns around**.",
        ask: "Make $y = -(x + 3)^2 + 4$.",
        scene: { kind: "parabola", x: [-7, 5], y: [-6, 7], a: -1, from: [1, 1], to: [-3, 4] },
        no: "$x + 3$ is 0 when $x$ is $-3$. The top is 4 high.",
        why: "Plus 3 inside puts it at $-3$. It opens down, so 4 is the highest it gets.",
      },
      {
        do: "tap",
        say: "A maximum is **how high**, not where.",
        ask: "The vertex is $(3, 7)$ and it opens down. Tap the maximum value.",
        text: "$($ $3,$ {$7$} $)$",
        no: "3 says where it happens. How high does it get?",
        why: "The maximum value is 7. It happens at $x = 3$.",
      },
    ],
  },
  {
    id: "m-graphs-of-quadratics-form",
    title: "Pick the right form",
    steps: [
      {
        do: "sort",
        say: "Each form shows you something for free.",
        ask: "What can you read right off it?",
        bins: ["The vertex", "The x-intercepts"],
        cards: [
          {
            text: "$y = 2(x - 1)^2 + 5$",
            bin: 0,
            no: "One square and a number: the vertex is $(1, 5)$.",
          },
          { text: "$y = (x + 1)(x - 7)$", bin: 1, no: "Two factors: it crosses at $-1$ and 7." },
          {
            text: "$y = -(x + 4)^2 - 2$",
            bin: 0,
            no: "One square and a number: the vertex is $(-4, -2)$.",
          },
          { text: "$y = 3x(x - 6)$", bin: 1, no: "Two factors: it crosses at 0 and 6." },
        ],
        why: "A square shows the vertex. Two factors show the x-intercepts.",
      },
      {
        do: "choose",
        say: "At $x = 0$, only the last number is left. That is the **y-intercept**.",
        ask: "Where does $y = 2x^2 - 5x + 3$ cross the $y$-axis?",
        options: ["$(0, 3)$", "$(0, -5)$", "$(3, 0)$"],
        right: 0,
        no: [
          null,
          "At $x = 0$, the $-5x$ is 0 too.",
          "That point is on the $x$-axis. On the $y$-axis, $x$ is 0.",
        ],
        why: "$2(0)^2 - 5(0) + 3 = 3$.",
      },
      {
        do: "work",
        say: "No vertex in sight? It sits **halfway** between the crossings.",
        text: "$y = 2(x + 1)(x - 7)$. How low does it go?",
        lines: [
          {
            say: "It crosses at",
            show: "$-1$ and $7$",
            wrong: ["$1$ and $-7$"],
            no: ["$x + 1$ is 0 when $x$ is $-1$."],
          },
          {
            say: "Halfway between them",
            show: "$x = 3$",
            wrong: ["$x = 4$"],
            no: ["Add them and halve: $(-1 + 7)$ over 2."],
          },
          {
            say: "Put 3 in",
            show: "$y = 2(4)(-4) = -32$",
            wrong: ["$y = 3$"],
            no: ["3 is where it happens. The question asks how low it goes."],
          },
        ],
        why: "The lowest point is $(3, -32)$.",
      },
      {
        do: "work",
        say: "In $ax^2 + bx + c$, the vertex is at $x = -\\frac{b}{2a}$.",
        text: "$f(x) = -3x^2 + 18x - 20$. What is its maximum?",
        lines: [
          {
            say: "Where it happens",
            show: "$x = \\frac{-18}{-6} = 3$",
            wrong: ["$x = \\frac{18}{-6} = -3$"],
            no: ["It is minus $b$: $-18$ over $-6$."],
          },
          {
            say: "How high it is",
            show: "$f(3) = -27 + 54 - 20 = 7$",
            wrong: ["$f(3) = 27 + 54 - 20 = 61$"],
            no: ["$-3$ times 9 is $-27$."],
          },
        ],
        why: "The maximum is 7. The 3 only says where.",
      },
    ],
  },
  {
    id: "m-graphs-of-quadratics-equation",
    title: "Write the equation from points",
    steps: [
      {
        do: "work",
        say: "The vertex gives every number but $a$. **One more point** gives $a$.",
        text: "A parabola has its vertex at $(3, -2)$ and passes through $(5, 10)$. What is $a$?",
        at: { x: 5, y: 10, a: 3 },
        lines: [
          {
            say: "Vertex form",
            show: "$y = a(x - 3)^2 - 2$",
            wrong: ["$y = a(x + 3)^2 - 2$"],
            no: ["The sign inside turns around: a vertex at 3 gives $x - 3$."],
          },
          {
            say: "Put $(5, 10)$ in",
            show: "$10 = a(5 - 3)^2 - 2$",
            wrong: ["$5 = a(10 - 3)^2 - 2$"],
            no: ["In $(5, 10)$, $x$ is 5 and $y$ is 10."],
          },
          {
            say: "So $12 = 4a$",
            show: "$a = 3$",
            wrong: ["$a = 6$"],
            no: ["$(5 - 3)^2$ is 4, not 2."],
          },
        ],
        why: "The equation is $y = 3(x - 3)^2 - 2$.",
      },
      {
        do: "choose",
        say: "Three points and no vertex? Type them in a table and press **Add Regression**.",
        text: "A parabola passes through $(0, 5)$, $(1, 2)$ and $(3, 2)$.",
        ask: "What do you pick from the menu?",
        options: ["Linear Regression", "Quadratic Regression", "Exponential Regression"],
        right: 1,
        no: [
          "Linear gives a straight line. A parabola is a curve with $x^2$.",
          null,
          "Exponential puts $x$ in the exponent. A parabola has $x^2$.",
        ],
        why: "The calculator shows $a = 1$, $b = -4$ and $c = 5$: $y = x^2 - 4x + 5$.",
      },
    ],
  },
];

export default parts;
