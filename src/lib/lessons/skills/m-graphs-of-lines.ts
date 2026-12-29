import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-graphs-of-lines",
  spot: "The words $x$-intercept, $y$-intercept, shifted or translated, or a question about which graph fits, with the equation of a line.",
  rules: [
    "$y = mx + b$",
    "Intercept: set the other letter to 0",
    "Up 3: add 3 to the right side",
    "Right 3: $x$ becomes $x - 3$",
  ],
  figure: {
    kind: "plane",
    x: [-4, 12],
    y: [-10, 4],
    draw: [
      { line: [0.75, -6], label: "3x − 4y = 24", tone: "blue" },
      { point: [8, 0], label: "(8, 0)", tone: "green" },
      { point: [0, -6], label: "(0, −6)", tone: "gold" },
    ],
  },
  strategy: {
    name: "Name the form first",
    steps: [
      "Name the form: $y = mx + b$ or $Ax + By = C$.",
      "For an intercept, set the other letter to 0 and solve.",
      "To match a graph, get $y$ alone: $m$ is the slope, and $b$ is the crossing on the $y$-axis.",
      "To move a line up or down, add or subtract on the right side. To move a line sideways, change every $x$.",
    ],
  },
  tries: [
    {
      text: "What is the $x$-intercept of the line $3x - 4y = 24$?",
      choices: ["$(0, -6)$", "$(-6, 0)$", "$(8, 0)$", "$(0, 8)$"],
      right: 2,
      why: "On the $x$-axis, $y = 0$, so $3x = 24$ and $x = 8$. The point is $(8, 0)$. $(0, -6)$ is the $y$-intercept, the **Wrong intercept** trap.",
      twin: {
        text: "What is the $x$-intercept of the line $2x + 5y = 30$?",
        choices: ["$(15, 0)$", "$(0, 6)$", "$(6, 0)$", "$(0, 15)$"],
        right: 0,
        why: "On the $x$-axis, $y = 0$, so $2x = 30$ and $x = 15$. The point is $(15, 0)$. $(0, 6)$ is the $y$-intercept, the **Wrong intercept** trap.",
      },
    },
    {
      text: "In the $xy$-plane, the graph of $y = 3x - 2$ is shifted 4 units to the right. Which equation defines the new line?",
      choices: ["$y = 3x + 10$", "$y = 3x - 6$", "$y = 3x + 2$", "$y = 3x - 14$"],
      right: 3,
      why: "Right 4 means $x$ becomes $x - 4$: $y = 3(x - 4) - 2 = 3x - 14$. Check: the point $(0, -2)$ moves to $(4, -2)$, and $3(4) - 14 = -2$. $y = 3x + 10$ is the **Sideways sign flip** trap: it uses $x + 4$. $y = 3x + 2$ moves the line up 4, and $y = 3x - 6$ moves the line down 4.",
      twin: {
        text: "In the $xy$-plane, the graph of $y = -2x + 1$ is shifted 3 units to the left. Which equation defines the new line?",
        choices: ["$y = -2x + 7$", "$y = -2x - 5$", "$y = -2x - 2$", "$y = -2x + 4$"],
        right: 1,
        why: "Left 3 means $x$ becomes $x + 3$: $y = -2(x + 3) + 1 = -2x - 5$. Check: the point $(0, 1)$ moves to $(-3, 1)$, and $-2(-3) - 5 = 1$. $y = -2x + 7$ is the **Sideways sign flip** trap: it uses $x - 3$. $y = -2x + 4$ moves the line up 3, and $y = -2x - 2$ moves the line down 3.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong intercept",
      text: "The $x$-intercept has $y = 0$. The $y$-intercept has $x = 0$. Mixing them up gives the other intercept, which is often one of the choices.",
    },
    {
      name: "A is not slope",
      text: "In $Ax + By = C$, the slope is not $A$. Get $y$ alone first: $2x + 5y = 10$ becomes $y = -\\frac{2}{5}x + 2$, so the slope is $-\\frac{2}{5}$.",
    },
    {
      name: "Sideways sign flip",
      text: "Right 3 is $x - 3$, not $x + 3$. Check with one point: move the point, then see if the new equation is true there.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Click the axis dots",
    steps: [
      "Type the line exactly as given. There is no need to solve for $y$.",
      "Click the line so gray dots appear.",
      "Click the dot on each axis to read the intercepts.",
    ],
    type: ["3x-4y=24"],
    note: "The dots read $(8, 0)$ and $(0, -6)$. Setting $y = 0$ by hand is often just as fast: $3x = 24$, so $x = 8$.",
  },
  quiz: [
    {
      text: "In the $xy$-plane, the graph of $y = 4x - 9$ is shifted up 5 units. Which equation defines the new line?",
      choices: ["$y = 4x - 14$", "$y = 9x - 9$", "$y = 4x + 5$", "$y = 4x - 4$"],
      right: 3,
      why: "Up 5 makes every $y$ greater by 5, so add 5 to the right side: $y = 4x - 9 + 5 = 4x - 4$. $y = 4x - 14$ moves the line down 5. $y = 9x - 9$ adds the 5 to the slope, which tilts the line instead of moving it. $y = 4x + 5$ puts 5 in place of $-9$, but the line has to start from where it was.",
      subject: "math",
    },
    {
      text: "To find the $x$-intercept of the line $6x - 5y = 30$, what should you do first?",
      choices: [
        "Read 6, the number in front of $x$, as the intercept.",
        "Set $x = 0$ and solve for $y$.",
        "Set $y = 0$ and solve for $x$.",
        "Solve for $y$ and read the slope.",
      ],
      right: 2,
      why: "The $x$-intercept sits on the $x$-axis, where $y = 0$. Then $6x = 30$, so $x = 5$, and the intercept is $(5, 0)$. Setting $x = 0$ is the Wrong intercept: it finds the $y$-intercept, $(0, -6)$. The 6 in front of $x$ is a coefficient, not an intercept. The slope, $\\frac{6}{5}$, tells how steep the line is, not where it crosses.",
      subject: "math",
    },
    {
      text: "Which statement describes the graph of $2x + 5y = 10$ in the $xy$-plane?",
      choices: [
        "The line falls from left to right and crosses the $y$-axis at 2.",
        "The line rises from left to right and crosses the $y$-axis at 2.",
        "The line falls from left to right and crosses the $y$-axis at 10.",
        "The line rises from left to right and crosses the $y$-axis at 5.",
      ],
      right: 0,
      why: "Get $y$ alone: $5y = -2x + 10$, so $y = -\\frac{2}{5}x + 2$. The slope is negative, so the line falls, and the line crosses the $y$-axis at 2. Rising is the **A is not slope** trap: it reads the 2 in front of $x$ as the slope. 10 is the number on the right before dividing by 5. 5 is where the line crosses the $x$-axis, the **Wrong intercept** trap.",
      subject: "math",
    },
    {
      text: "Which line crosses the $x$-axis at $(6, 0)$?",
      choices: ["$y = x + 6$", "$x + 2y = 6$", "$2x + y = 6$", "$y = 6x$"],
      right: 1,
      why: "Set $y = 0$ in each. In $x + 2y = 6$, that leaves $x = 6$, so the line crosses at $(6, 0)$. In $2x + y = 6$, $2x = 6$ gives $x = 3$; its $y$-intercept is $(0, 6)$, the Wrong intercept. $y = x + 6$ crosses the $x$-axis at $(-6, 0)$ and the $y$-axis at $(0, 6)$. $y = 6x$ passes through $(0, 0)$.",
      subject: "math",
    },
    {
      text: "In the $xy$-plane, the graph of $kx - 3y = 24$ crosses the $x$-axis at $(6, 0)$, where $k$ is a constant. What is the value of $k$?",
      choices: ["$\\frac{1}{4}$", "$4$", "$8$", "$144$"],
      right: 1,
      why: "The point $(6, 0)$ is on the line, so put in $x = 6$ and $y = 0$: $6k = 24$ and $k = 4$. $\\frac{1}{4}$ divides 6 by 24, upside down. 144 multiplies 24 by 6 instead of dividing. 8 divides 24 by the 3 in front of $y$, but the $y$ term is 0 at this point.",
      subject: "math",
    },
  ],
};

export default lesson;
