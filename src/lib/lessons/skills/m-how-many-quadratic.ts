import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-how-many-quadratic",
  spot: "A quadratic equation, or a line and a curve, with the words how many, exactly one, two distinct or no real solutions. Often a constant is missing, and the number of solutions tells you its value.",
  rules: [
    "discriminant: $b^2 - 4ac$",
    "$b^2 - 4ac > 0$: two solutions",
    "$b^2 - 4ac = 0$: one solution",
    "$b^2 - 4ac < 0$: no real solutions",
  ],
  figure: {
    kind: "plane",
    x: [-3, 5],
    y: [-5, 7],
    draw: [
      { parabola: [1, 1, -4], label: "two", tone: "green" },
      { parabola: [1, 1, 0], label: "one", tone: "gold" },
      { parabola: [1, 1, 3], label: "none", tone: "red" },
      { point: [-1, 0], tone: "green" },
      { point: [3, 0], tone: "green" },
      { point: [1, 0], tone: "gold" },
    ],
  },
  strategy: {
    name: "Find the discriminant",
    steps: [
      "A line and a curve? Set the two sides equal first.",
      "Move every term to one side, so the other side is 0. Read $a$, $b$ and $c$.",
      "How many solutions? Find $b^2 - 4ac$ and look at its sign.",
      "Exactly one, and a constant is missing? Type the discriminant with $\\sim 0$ on the calculator.",
      "Two or none, and an integer is asked? Find where the discriminant is 0. Then test the integer just below that edge and the integer just above it, and keep the one that gives the number of solutions you need.",
    ],
  },
  tries: [
    {
      text: "How many real solutions does $3x^2 + 2x + 4 = 0$ have?",
      choices: [
        "No real solutions",
        "Exactly one real solution",
        "Exactly two real solutions",
        "Infinitely many solutions",
      ],
      right: 0,
      why: "Here $a = 3$, $b = 2$ and $c = 4$. The discriminant is $2^2 - 4(3)(4) = 4 - 48 = -44$. The discriminant is negative, so the curve never meets the x-axis. Exactly two comes from adding $4ac$ instead of subtracting it.",
      twin: {
        text: "How many real solutions does $9x^2 - 6x + 1 = 0$ have?",
        choices: [
          "No real solutions",
          "Exactly one real solution",
          "Exactly two real solutions",
          "Infinitely many solutions",
        ],
        right: 1,
        why: "Here $a = 9$, $b = -6$ and $c = 1$. The discriminant is $(-6)^2 - 4(9)(1) = 36 - 36 = 0$, so the curve touches the x-axis once. No real solutions is the **Negative b squared** trap: it takes $(-6)^2$ for $-36$.",
      },
    },
    {
      text: "In the equation $5x^2 + 30x + c = 0$, $c$ is a constant. The equation has exactly one real solution. What is the value of $c$?",
      choices: ["$9$", "$45$", "$180$", "$225$"],
      right: 1,
      why: "Exactly one solution means the discriminant is 0: $30^2 - 4(5)c = 0$, so $900 = 20c$ and $c = 45$. On the calculator, type $30^2 - 4 \\cdot 5 \\cdot c \\sim 0$. 180 leaves the 4 out of $4ac$. 225 leaves out $a$. 9 completes the square in $x^2 + 6x$ and forgets the 5 in front.",
      twin: {
        text: "In the equation $2x^2 - 24x + c = 0$, $c$ is a constant. The equation has exactly one real solution. What is the value of $c$?",
        choices: ["$36$", "$144$", "$288$", "$72$"],
        right: 3,
        why: "Exactly one solution means the discriminant is 0: $(-24)^2 - 4(2)c = 0$, so $576 = 8c$ and $c = 72$. On the calculator, type $(-24)^2 - 4 \\cdot 2 \\cdot c \\sim 0$. 288 leaves the 4 out of $4ac$. 144 leaves out $a$. 36 completes the square in $x^2 - 12x$ and forgets the 2 in front.",
      },
    },
    {
      text: "The graphs of $y = x^2 + 4x + 1$ and $y = -2x + k$, where $k$ is a constant, intersect at exactly one point. What is the value of $k$?",
      choices: ["$8$", "$-3$", "$-8$", "$10$"],
      right: 2,
      why: "Set them equal and make one side 0: $x^2 + 6x + (1 - k) = 0$. Exactly one solution means $36 - 4(1 - k) = 0$, so $1 - k = 9$ and $k = -8$. 8 turns the sign around at the end. $-3$ is the height of the vertex, which works only for a horizontal line. 10 adds 1 and 9.",
      twin: {
        text: "The graphs of $y = x^2 - 2x + 6$ and $y = 4x + k$, where $k$ is a constant, intersect at exactly one point. What is the value of $k$?",
        choices: ["$-3$", "$3$", "$5$", "$15$"],
        right: 0,
        why: "Set them equal and make one side 0: $x^2 - 6x + (6 - k) = 0$. Exactly one solution means $36 - 4(6 - k) = 0$, so $6 - k = 9$ and $k = -3$. 3 turns the sign around at the end. 5 is the height of the vertex, which works only for a horizontal line. 15 adds 6 and 9.",
      },
    },
  ],
  traps: [
    {
      name: "Negative b squared",
      text: "$b^2$ is never negative. When $b = -6$, $b^2$ is $(-6)^2 = 36$, not $-36$. Put a negative $b$ in parentheses.",
    },
    {
      name: "Not set to zero",
      text: "Read $a$, $b$ and $c$ only when one side is 0. In $5x^2 + 20 = nx$, $b$ is $-n$, and you see that only after you move $nx$ over.",
    },
    {
      name: "Stopping on the edge",
      text: "Where the discriminant is exactly 0, there is one solution. When a question says two solutions, or none, that value itself does not count. Go one integer farther.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Regress it, or count lines",
    steps: [
      "Exactly one solution: type the discriminant with its numbers and ~ 0. The calculator shows the constant.",
      "Two solutions, or none: move every term to one side and type the equation with = 0 and no y. Each vertical line is one real solution.",
      "Add a slider for the constant and set its step to 1. Start at any integer the question allows, and watch where the number of lines changes. Zoom out before you trust that there are no lines.",
    ],
    type: ["20^2 - 4*4*c ~ 0", "2x^2 - bx + 32 = 0", "b = 1"],
    note: "The first line shows c = 25. For the second, there are no lines from b = 1 to 15, one line at 16 and two lines from 17 on.",
  },
  quiz: [
    {
      text: "Which equation has exactly one real solution?",
      choices: ["$x^2 + 6x + 9 = 0$", "$x^2 + 6x - 9 = 0$", "$x^2 + 9 = 0$", "$x^2 - 9 = 0$"],
      right: 0,
      why: "Only the count is asked, so find $b^2 - 4ac$ for each and look for 0. For $x^2 + 6x + 9$: $36 - 36 = 0$, so one solution, $x = -3$. The look-alike $x^2 + 6x - 9$ gives $36 + 36 = 72$, two solutions: a negative $c$ makes $-4ac$ positive. $x^2 + 9$ gives $-36$, no real solutions. $x^2 - 9$ gives 36, two solutions, 3 and $-3$.",
      subject: "math",
    },
    {
      text: "In the $xy$-plane, the graph of $y = -(x - 4)^2 + 9$ intersects the line $y = c$ at exactly one point. What is the value of $c$?",
      choices: ["$-9$", "$-7$", "$4$", "$9$"],
      right: 3,
      why: "A horizontal line meets a parabola once only at the vertex. The vertex is $(4, 9)$, so $c$ is its height, 9. The tempting 4 is where the vertex is, not how high. $-7$ is the y-intercept, $-(0 - 4)^2 + 9$, and the line $y = -7$ meets the curve twice. $-9$ turns the sign of the height around.",
      subject: "math",
    },
    {
      text: "In the equation $x^2 - kx + 16 = 0$, $k$ is a positive constant. The equation has exactly one real solution. What is the value of $k$?",
      choices: ["$4$", "$8$", "$32$", "$64$"],
      right: 1,
      why: "Exactly one solution means the discriminant is 0: $(-k)^2 - 4(1)(16) = 0$, so $k^2 = 64$ and $k = 8$. Check: $x^2 - 8x + 16 = (x - 4)^2$. The tempting 64 stops at $k^2$ and forgets the square root. 4 drops the 4 in $4ac$ and solves $k^2 = 16$. 32 doubles 16 instead of doubling its square root, 4.",
      subject: "math",
    },
    {
      text: "The equation $ax^2 + 14x + 7 = 0$ has exactly one real solution, and $a$ is a nonzero constant. Which line, typed on the calculator, gives the value of $a$?",
      choices: [
        "$14 - 4 \\cdot a \\cdot 7 \\sim 0$",
        "$14^2 + 4 \\cdot a \\cdot 7 \\sim 0$",
        "$14^2 - 4 \\cdot a \\cdot 7 \\sim 0$",
        "$a + 14 + 7 \\sim 0$",
      ],
      right: 2,
      why: "One solution means the discriminant, $b^2 - 4ac$, is 0. With $b = 14$ and $c = 7$, that is $14^2 - 4 \\cdot a \\cdot 7 \\sim 0$, and the calculator shows $a = 7$. Leaving out the square gives 0.5. A plus sign gives $-7$. $a + 14 + 7$ is the left side at $x = 1$, which is not the discriminant.",
      subject: "math",
    },
    {
      text: "In the equation $3x^2 + bx + 12 = 0$, $b$ is an integer. The equation has no real solutions. What is the greatest possible value of $b$?",
      choices: ["$11$", "$12$", "$13$", "$143$"],
      right: 0,
      why: "No real solutions means the discriminant is below 0: $b^2 - 4(3)(12) < 0$, so $b^2 < 144$. The greatest integer with a square below 144 is 11. The tempting 12 is the **Stopping on the edge** trap: at 12 the discriminant is exactly 0, so there is one solution. 13 is on the other side of the edge, where there are two solutions. 143 is the greatest integer below 144, but that is $b^2$, not $b$.",
      subject: "math",
    },
  ],
};

export default lesson;
