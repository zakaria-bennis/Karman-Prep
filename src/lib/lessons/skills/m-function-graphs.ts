import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-function-graphs",
  spot: "The graph or a table of $y = f(x)$ is shown and a value like $f(3)$ is asked. Or a graph is moved, and the question asks for a new point or the new rule, like $f(x - 2) + 5$.",
  rules: [
    "$f(3)$: the height at $x = 3$",
    "$f(x) + k$: up $k$",
    "$f(x - h)$: right $h$",
    "$f(x + h)$: left $h$",
  ],
  figure: {
    kind: "plane",
    x: [-4, 6],
    y: [-3, 8],
    draw: [
      { parabola: [1, -1, 1], label: "f(x)", tone: "blue" },
      { parabola: [1, 2, -1], label: "f(x − 3) − 2", tone: "warm" },
      { segment: [-1, 1, 2, 1], label: "right 3", tone: "ink" },
      { segment: [2, 1, 2, -1], label: "down 2", tone: "ink" },
      { point: [-1, 1], tone: "blue" },
      { point: [2, -1], tone: "gold" },
    ],
  },
  strategy: {
    name: "Track one point",
    steps: [
      "Input given, like $f(3)$: go to 3 on the x-axis, then up or down to the curve. Read the height.",
      "Output given, like $f(x) = 3$: go to 3 on the y-axis, then sideways to the curve. Read $x$.",
      "Graph moved? The number inside the parentheses moves it sideways, opposite the sign.",
      "The number outside moves it up or down, as the sign says.",
      "Check with one point you know.",
    ],
  },
  tries: [
    {
      text: "The graph of $y = f(x)$ is shown. What is the value of $f(3)$?",
      figure: { kind: "plane", x: [-2, 6], y: [-3, 6], draw: [{ parabola: [-1, 2, 5] }] },
      choices: ["$1$", "$2$", "$5$", "$4$"],
      right: 3,
      why: "3 is the input, so go to 3 on the x-axis and straight up to the curve. The height there is 4, so $f(3) = 4$. 5 is the highest point of the graph, at $x = 2$. 1 is $f(0)$, where the graph crosses the y-axis. 2 is the $x$ of the highest point.",
      twin: {
        text: "The graph of $y = f(x)$ is shown. What is the value of $f(1)$?",
        figure: { kind: "plane", x: [-5, 3], y: [-4, 6], draw: [{ parabola: [1, -1, -3] }] },
        choices: ["$-3$", "$1$", "$-2$", "$-1$"],
        right: 1,
        why: "1 is the input, so go to 1 on the x-axis and straight up to the curve. The height there is 1, so $f(1) = 1$. $-3$ is the lowest point of the graph, at $x = -1$. $-2$ is $f(0)$, where the graph crosses the y-axis. $-1$ is the $x$ of the lowest point.",
      },
    },
    {
      text: "The graph of $y = f(x)$ is shown. For what value of $x$ is $f(x) = 8$?",
      figure: { kind: "plane", x: [-3, 5], y: [-1, 10], draw: [{ exp: [2, 2] }] },
      choices: ["$2$", "$3$", "$4$", "$8$"],
      right: 0,
      why: "8 is the output, so go to 8 on the y-axis and sideways to the curve. The curve is 8 high at $x = 2$. 8 is the **Swapped input and output** trap: it is the height, not $x$. 4 is the height at $x = 1$. At $x = 3$ the curve is already above the picture.",
      twin: {
        text: "The graph of $y = f(x)$ is shown. For what value of $x$ is $f(x) = 1$?",
        figure: { kind: "plane", x: [-1, 7], y: [-1, 10], draw: [{ exp: [8, 0.5] }] },
        choices: ["$1$", "$4$", "$3$", "$8$"],
        right: 2,
        why: "1 is the output, so go to 1 on the y-axis and sideways to the curve. The curve is 1 high at $x = 3$. 4 is the **Swapped input and output** trap: it is the height at $x = 1$. 1 is the height itself, not $x$. 8 is the height at $x = 0$.",
      },
    },
    {
      text: "The graph of $y = f(x)$ has its vertex at $(2, -1)$. Where is the vertex of the graph of $y = f(x + 4) + 3$?",
      choices: ["$(6, 2)$", "$(-2, 2)$", "$(-2, -4)$", "$(6, -4)$"],
      right: 1,
      why: "Inside, $x + 4$ moves the graph left 4, opposite the sign: $2 - 4 = -2$. Outside, $+3$ moves the graph up 3: $-1 + 3 = 2$. $(6, 2)$ is the **Backward shift** trap: it moves right instead of left.",
      twin: {
        text: "The graph of $y = f(x)$ has its vertex at $(-3, 5)$. Where is the vertex of the graph of $y = f(x - 2) - 4$?",
        choices: ["$(-5, 1)$", "$(-1, 9)$", "$(-5, 9)$", "$(-1, 1)$"],
        right: 3,
        why: "Inside, $x - 2$ moves the graph right 2, opposite the sign: $-3 + 2 = -1$. Outside, $-4$ moves the graph down 4: $5 - 4 = 1$. $(-5, 1)$ is the **Backward shift** trap: it moves left instead of right.",
      },
    },
  ],
  traps: [
    {
      name: "Swapped input and output",
      text: "$f(3)$ asks for the height at $x = 3$. $f(x) = 3$ asks for the $x$ where the height is 3. The answer to the other question is often one of the choices.",
    },
    {
      name: "Backward shift",
      text: "$f(x - 3)$ moves the graph right 3, not left. The new graph needs an input 3 greater to reach the same output. Outside the parentheses, the sign means what it says.",
    },
    {
      name: "Shift added twice",
      text: "When the graph of $y = f(x) + 2$ is shown, $f$ itself is 2 lower than the picture. Subtract the 2. Do not add it again.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Shift it, then compare",
    steps: [
      "Define the rule you know as f(x) on the first line.",
      "Type the moved graph with f, exactly as the shift is written.",
      "Type each choice on its own line. The right one lies exactly on top of the moved graph.",
    ],
    type: ["f(x) = 6/x + 2", "y = f(x - 4) - 5", "y = 6/(x - 4) - 3"],
    note: "The second and third graphs are the same curve, so moving right 4 and down 5 gives $\\frac{6}{x - 4} - 3$. When a point is all you have, add and subtract by hand.",
  },
  quiz: [
    {
      text: "In the $xy$-plane, the graph of $y = f(x)$ has x-intercepts $(-2, 0)$ and $(5, 0)$ and y-intercept $(0, -10)$. Which statement must be true?",
      choices: ["$f(0) = 5$", "$f(-10) = 0$", "$f(5) = 0$", "$f(0) = -2$"],
      right: 2,
      why: "A point $(a, b)$ on the graph says $f(a) = b$. So $(5, 0)$ says $f(5) = 0$. The tempting $f(0) = 5$ and $f(0) = -2$ are the **Swapped input and output** trap: 5 and $-2$ are inputs. The y-intercept says $f(0) = -10$, and $f(-10) = 0$ swaps its two numbers.",
      subject: "math",
    },
    {
      text: "The graph of $y = f(x) + 5$ is the graph of $y = f(x)$ moved up 5. How is the graph of $y = f(x + 5)$ moved?",
      choices: ["Up 5", "Down 5", "Left 5", "Right 5"],
      right: 2,
      why: "The $+5$ is inside the parentheses, so it moves the graph sideways, opposite the sign: left 5. Check with a point: if $f(0) = 2$, the new graph reaches 2 when $x + 5 = 0$, at $x = -5$. Right 5 is the **Backward shift** trap. Up 5 treats the inside number like the outside one, which answers the other question. Down 5 mixes both mistakes.",
      subject: "math",
    },
    {
      text: "The point $(2, 5)$ is on the graph of $y = h(x)$. Which point must be on the graph of $y = h(x - 4) - 1$?",
      choices: ["$(-2, 4)$", "$(-2, 6)$", "$(2, 0)$", "$(6, 4)$"],
      right: 3,
      why: "Inside, $x - 4$ moves the graph right 4, so $x$ goes from 2 to 6. Outside, $-1$ moves the graph down 1, so $y$ goes from 5 to 4: the point is $(6, 4)$. The tempting $(-2, 4)$ is the **Backward shift** trap: it moves left. $(-2, 6)$ flips both moves. $(2, 0)$ takes both numbers off the y-value, but the inside number moves the graph sideways.",
      subject: "math",
    },
    {
      text: "The function $f$ is defined by $f(x) = \\frac{3}{x^2} + 4$. The graph of $y = f(x)$ is moved 2 units left and 6 units down to make the graph of $y = g(x)$. Which equation defines $g$?",
      choices: [
        "$g(x) = \\frac{3}{(x + 2)^2} - 2$",
        "$g(x) = \\frac{3}{(x - 2)^2} - 2$",
        "$g(x) = \\frac{3}{x^2 + 2} - 2$",
        "$g(x) = \\frac{3}{(x + 2)^2} + 10$",
      ],
      right: 0,
      why: "Left 2 puts $x + 2$ in the place of $x$, in parentheses, and the square stays outside: $(x + 2)^2$. Down 6 changes the 4 to $4 - 6 = -2$. $(x - 2)^2$ is the **Backward shift** trap: it moves the graph right. $x^2 + 2$ adds the 2 after squaring, so the graph does not move left. $+\\,10$ moves the graph up 6.",
      subject: "math",
    },
    {
      text: "The function $f$ is defined by $f(x) = 2^x + k$, where $k$ is a constant. The graph of $y = f(x) + 6$ crosses the y-axis at $(0, 10)$. What is the value of $k$?",
      choices: ["$9$", "$3$", "$4$", "$15$"],
      right: 1,
      why: "The graph with the $+\\,6$ is 10 high at $x = 0$, so $f(0) = 10 - 6 = 4$. And $f(0) = 2^0 + k = 1 + k$, so $k = 3$. The tempting 4 is $f(0)$, before the 1 from $2^0$ comes off. 9 forgets the 6: it solves $1 + k = 10$. 15 is the **Shift added twice** trap: it uses $10 + 6 = 16$.",
      subject: "math",
    },
  ],
};

export default lesson;
