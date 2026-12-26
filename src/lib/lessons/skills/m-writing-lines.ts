import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-writing-lines",
  spot: "Two points, two values such as $f(2) = 9$, a table, a graph, or a slope and a point, and the question asks which equation defines the line or the function.",
  rules: [
    "$m = \\frac{y_2 - y_1}{x_2 - x_1}$",
    "$y = mx + b$: put in a point to find $b$",
    "$y - y_1 = m(x - x_1)$",
  ],
  figure: {
    kind: "plane",
    x: [-1, 7],
    y: [-1, 14],
    draw: [
      { line: [2, 1], label: "y = 2x + 1", tone: "blue" },
      { segment: [2, 5, 5, 5], label: "3 right", tone: "warm" },
      { segment: [5, 5, 5, 11], label: "6 up", tone: "green" },
      { point: [2, 5], label: "(2, 5)", tone: "ink" },
      { point: [5, 11], label: "(5, 11)", tone: "ink" },
      { point: [0, 1], label: "b = 1", tone: "gold" },
    ],
  },
  strategy: {
    name: "Slope, then b",
    steps: [
      "Write what you have as points: $f(2) = 9$ is $(2, 9)$, and each table row is a point.",
      "Find the slope from two points, or read the slope that is given.",
      "Put the slope and one point into $y = mx + b$ and solve for $b$.",
      "Check with the other point. Then answer what is asked: the equation, a missing number or another value.",
    ],
  },
  tries: [
    {
      text: "For the linear function $f$, $f(2) = 5$ and $f(6) = 17$. Which equation defines $f$?",
      choices: [
        "$f(x) = 3x + 5$",
        "$f(x) = 3x - 1$",
        "$f(x) = \\frac{1}{3}x + 15$",
        "$f(x) = 3x + 11$",
      ],
      right: 1,
      why: "The points are $(2, 5)$ and $(6, 17)$. The slope is $\\frac{17 - 5}{6 - 2} = 3$. Then $5 = 3(2) + b$, so $b = -1$. $f(x) = 3x + 5$ is the **Point for b** trap: 5 is the value at $x = 2$, not at $x = 0$.",
      twin: {
        text: "For the linear function $g$, $g(3) = 14$ and $g(8) = 4$. Which equation defines $g$?",
        choices: [
          "$g(x) = -2x + 14$",
          "$g(x) = 2x + 8$",
          "$g(x) = -2x + 20$",
          "$g(x) = -\\frac{1}{2}x + 8$",
        ],
        right: 2,
        why: "The points are $(3, 14)$ and $(8, 4)$. The slope is $\\frac{4 - 14}{8 - 3} = -2$. Then $14 = -2(3) + b$, so $b = 20$. $g(x) = -2x + 14$ is the **Point for b** trap: 14 is the value at $x = 3$, not at $x = 0$.",
      },
    },
    {
      text: "A line has a slope of $-4$ and passes through $(3, -2)$. Which equation defines the line?",
      choices: ["$y = -4x + 10$", "$y = -4x - 14$", "$y = -4x - 2$", "$y = -4x - 5$"],
      right: 0,
      why: "Put the point into $y = -4x + b$: $-2 = -4(3) + b$, so $-2 = -12 + b$ and $b = 10$. Check: $-4(3) + 10 = -2$. $y = -4x - 14$ takes 12 away from $-2$ instead of adding 12. $y = -4x - 2$ is the **Point for b** trap. $y = -4x - 5$ swaps the 3 and the $-2$.",
      twin: {
        text: "A line has a slope of 5 and passes through $(-2, 4)$. Which equation defines the line?",
        choices: ["$y = 5x - 6$", "$y = 5x + 4$", "$y = 5x - 22$", "$y = 5x + 14$"],
        right: 3,
        why: "Put the point into $y = 5x + b$: $4 = 5(-2) + b$, so $4 = -10 + b$ and $b = 14$. Check: $5(-2) + 14 = 4$. $y = 5x - 6$ takes 10 away from 4 instead of adding 10. $y = 5x + 4$ is the **Point for b** trap. $y = 5x - 22$ swaps the $-2$ and the 4.",
      },
    },
    {
      text: "The table shows values of the linear function $h$. What is the value of $k$?",
      figure: {
        kind: "data",
        chart: "table",
        head: ["x", "h(x)"],
        rows: [
          ["2", "31"],
          ["5", "19"],
          ["11", "k"],
        ],
        highlight: [[2, 1]],
      },
      choices: ["$7$", "$15$", "$-5$", "$-25$"],
      right: 2,
      why: "The slope is $\\frac{19 - 31}{5 - 2} = -4$. From $x = 5$ to $x = 11$ is 6 steps, so $k = 19 - 4 \\cdot 6 = -5$. 7 is the **Uneven table** trap: it takes away 12 again, but the last gap in $x$ is 6, not 3. 15 goes only one step. $-25$ goes 11 steps, but the walk begins at $x = 5$.",
      twin: {
        text: "The table shows values of the linear function $p$. What is the value of $k$?",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "p(x)"],
          rows: [
            ["1", "8"],
            ["3", "18"],
            ["9", "k"],
          ],
          highlight: [[2, 1]],
        },
        choices: ["$28$", "$48$", "$45$", "$23$"],
        right: 1,
        why: "The slope is $\\frac{18 - 8}{3 - 1} = 5$. From $x = 3$ to $x = 9$ is 6 steps, so $k = 18 + 5 \\cdot 6 = 48$. 28 is the **Uneven table** trap: it adds 10 again, but the last gap in $x$ is 6, not 2. 23 goes only one step. 45 is $5 \\cdot 9$, without $b = 3$.",
      },
    },
  ],
  traps: [
    {
      name: "Point for b",
      text: "$b$ is the value of $y$ at $x = 0$ only. For a line through $(4, 7)$, the 7 is not $b$. Put the point into $y = mx + b$ and solve for $b$.",
    },
    {
      name: "Upside-down slope",
      text: "The change in $y$ goes on top. For $(2, 5)$ and $(6, 17)$, the slope is $\\frac{12}{4} = 3$, not $\\frac{4}{12}$.",
    },
    {
      name: "Uneven table",
      text: "Look at the gaps between the $x$ values before you continue a pattern. When $x$ jumps by 3 and then by 6, $y$ changes twice as much the second time.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Let the table fit",
    steps: [
      "Add a table and type the two points: the $x$ values in $x_1$, the $y$ values in $y_1$.",
      "Press Add Regression on the table and pick Linear Regression.",
      "Read $m$ and $b$ under the table. For another value, look at the height of the line at that $x$.",
    ],
    type: ["x1: 2, 6", "y1: 5, 17"],
    note: "The screen shows $m = 3$ and $b = -1$, so $y = 3x - 1$. With a slope and one point there is nothing to fit, so solve for $b$ by hand.",
  },
  quiz: [
    {
      text: "Which equation defines the line that passes through $(0, 6)$ and $(4, 14)$?",
      choices: ["$y = 6x + 2$", "$y = 2x + 14$", "$y = \\frac{1}{2}x + 6$", "$y = 2x + 6$"],
      right: 3,
      why: "The slope is $\\frac{14 - 6}{4 - 0} = 2$. The point $(0, 6)$ is on the $y$-axis, so $b = 6$. $y = 6x + 2$ swaps the slope and $b$. $y = 2x + 14$ is the **Point for b** trap: 14 is the value at $x = 4$. A slope of $\\frac{1}{2}$ is the **Upside-down slope** trap.",
      subject: "math",
    },
    {
      text: "Ines wants the line with slope 3 through $(5, 2)$. She writes $y = 3x + 2$. What is her mistake?",
      choices: [
        "She used 2 as $b$, but 2 is the value at $x = 5$. The line is $y = 3x - 13$.",
        "She should have used 5 as $b$. The line is $y = 3x + 5$.",
        "She should have swapped 2 and 3. The line is $y = 2x + 3$.",
        "She should have added 15 to 2. The line is $y = 3x + 17$.",
      ],
      right: 0,
      why: "This is the **Point for b** trap. Put the point in: $2 = 3(5) + b$, so $2 = 15 + b$ and $b = -13$. Check: $3(5) - 13 = 2$. Using 5 as $b$ makes the same mistake with the other coordinate. The slope is given as 3, so 3 has to multiply $x$. Adding 15 gives a line through $(5, 32)$.",
      subject: "math",
    },
    {
      text: "The population of a town is a linear function of time. The town had 5,200 people 4 years after it was founded and 7,000 people 10 years after. Which function gives the number of people $t$ years after the town was founded?",
      choices: [
        "$P(t) = 300t + 5{,}200$",
        "$P(t) = 300t + 4{,}000$",
        "$P(t) = 700t$",
        "$P(t) = 1{,}800t + 5{,}200$",
      ],
      right: 1,
      why: "The points are $(4, 5200)$ and $(10, 7000)$. The slope is $\\frac{1800}{6} = 300$ people each year. Four years before the first count is $5200 - 4 \\cdot 300 = 4000$, so $b = 4{,}000$. Using 5,200 as $b$ is the **Point for b** trap. $700t$ divides 7,000 by 10 and gives 2,800 people at year 4. 1,800 is the change over 6 years, not 1 year.",
      subject: "math",
    },
    {
      text: "The graph of $2x + cy = 26$ passes through the point $(3, 4)$, where $c$ is a constant. What is the value of $c$?",
      choices: ["$4$", "$8$", "$5$", "$6$"],
      right: 2,
      why: "A point on the line makes the equation true: $2(3) + 4c = 26$. Then $4c = 20$ and $c = 5$. The 8 adds 6 to 26 instead of taking 6 away. The 6 comes from putting the point in backward, $2(4) + 3c = 26$. The 4 is the $y$ value of the point, not $c$.",
      subject: "math",
    },
    {
      text: "Line $k$ passes through $(-3, 11)$, $(1, 3)$ and $(a, -9)$. What is the value of $a$?",
      choices: ["$-3$", "$23$", "$5$", "$7$"],
      right: 3,
      why: "The slope is $\\frac{3 - 11}{1 - (-3)} = \\frac{-8}{4} = -2$. Then $3 = -2(1) + b$ gives $b = 5$, so the line is $y = -2x + 5$. Set $-2a + 5 = -9$: $-2a = -14$ and $a = 7$. The 5 is $b$, not $a$. The 23 puts $-9$ in for $x$: $-2(-9) + 5$. The $-3$ is the $x$ value of the first point.",
      subject: "math",
    },
  ],
};

export default lesson;
