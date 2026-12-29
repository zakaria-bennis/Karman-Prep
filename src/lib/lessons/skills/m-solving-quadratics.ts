import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-solving-quadratics",
  spot: "An equation with an $x^2$ term and the words solution, root, sum of the solutions or product of the solutions, or a story about an area or a product.",
  rules: [
    "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$",
    "$(x - p)(x - q) = 0$: $x = p$ or $x = q$",
    "sum of the solutions: $-\\frac{b}{a}$",
    "product of the solutions: $\\frac{c}{a}$",
  ],
  figure: {
    kind: "plane",
    x: [-4, 6],
    y: [-6, 8],
    draw: [
      { parabola: [1, 1, -4], label: "y = x² − 2x − 3", tone: "warm" },
      { point: [-1, 0], label: "x = −1", tone: "green" },
      { point: [3, 0], label: "x = 3", tone: "green" },
    ],
  },
  strategy: {
    name: "Zero, then factor",
    steps: [
      "Move every term to one side so it equals 0.",
      "Try to factor. When $a = 1$, find two numbers that multiply to $c$ and add to $b$.",
      "Set each factor equal to 0 and solve.",
      "No nice factors? Use the quadratic formula.",
      "Asked only for the sum or the product? Use $-\\frac{b}{a}$ or $\\frac{c}{a}$, and do not solve.",
    ],
  },
  tries: [
    {
      text: "What is the positive solution of $x^2 + 2x = 35$?",
      choices: ["$x = 7$", "$x = -7$", "$x = 5$", "$x = 35$"],
      right: 2,
      why: "Move 35 over: $x^2 + 2x - 35 = 0$. 7 and $-5$ multiply to $-35$ and add to 2, so $(x + 7)(x - 5) = 0$ and $x = -7$ or $x = 5$. The positive one is 5. $x = 7$ is the **Sign slips** trap: the factor $(x + 7)$ gives $-7$.",
      twin: {
        text: "What is the positive solution of $x^2 - x = 30$?",
        choices: ["$x = 6$", "$x = 5$", "$x = -5$", "$x = 30$"],
        right: 0,
        why: "Move 30 over: $x^2 - x - 30 = 0$. $-6$ and 5 multiply to $-30$ and add to $-1$, so $(x - 6)(x + 5) = 0$ and $x = 6$ or $x = -5$. The positive one is 6. $x = 5$ is the **Sign slips** trap: the factor $(x + 5)$ gives $-5$.",
      },
    },
    {
      text: "What is the sum of the solutions to $3x^2 - 24x + 10 = 0$?",
      choices: ["$8$", "$24$", "$-8$", "$\\frac{10}{3}$"],
      right: 0,
      why: "The sum of the solutions is $-\\frac{b}{a}$. With $a = 3$ and $b = -24$, that is $-\\frac{-24}{3} = 8$. $-8$ is the **Sign slips** trap: it leaves out the minus in front of $b$. 24 forgets to divide by $a$. $\\frac{10}{3}$ is the product of the solutions, $\\frac{c}{a}$.",
      twin: {
        text: "What is the sum of the solutions to $2x^2 + 18x - 7 = 0$?",
        choices: ["$9$", "$-\\frac{7}{2}$", "$-9$", "$-18$"],
        right: 2,
        why: "The sum of the solutions is $-\\frac{b}{a}$. With $a = 2$ and $b = 18$, that is $-\\frac{18}{2} = -9$. 9 is the **Sign slips** trap: it leaves out the minus in front of $b$. $-18$ forgets to divide by $a$. $-\\frac{7}{2}$ is the product of the solutions, $\\frac{c}{a}$.",
      },
    },
    {
      text: "What is the larger solution of $x^2 - 6x + 2 = 0$?",
      choices: ["$6 + \\sqrt{7}$", "$3 - \\sqrt{7}$", "$-3 + \\sqrt{7}$", "$3 + \\sqrt{7}$"],
      right: 3,
      why: "With $a = 1$, $b = -6$ and $c = 2$, the number under the root is $36 - 8 = 28$, and $\\sqrt{28} = 2\\sqrt{7}$. So $x = \\frac{6 \\pm 2\\sqrt{7}}{2} = 3 \\pm \\sqrt{7}$, and the larger is $3 + \\sqrt{7}$. $6 + \\sqrt{7}$ is the **Dividing only part** trap.",
      twin: {
        text: "What is the larger solution of $x^2 + 2x - 2 = 0$?",
        choices: ["$-2 + \\sqrt{3}$", "$-1 - \\sqrt{3}$", "$-1 + \\sqrt{3}$", "$1 + \\sqrt{3}$"],
        right: 2,
        why: "With $a = 1$, $b = 2$ and $c = -2$, the number under the root is $4 + 8 = 12$, and $\\sqrt{12} = 2\\sqrt{3}$. So $x = \\frac{-2 \\pm 2\\sqrt{3}}{2} = -1 \\pm \\sqrt{3}$, and the larger is $-1 + \\sqrt{3}$. $-2 + \\sqrt{3}$ is the **Dividing only part** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Not set to zero",
      text: "Factors only help when the other side is 0. From $x(x + 3) = 28$ you cannot say $x = 28$. Move the 28 over first.",
    },
    {
      name: "Sign slips",
      text: "The factor $(x + 7)$ gives $x = -7$, not 7. In the formula, the top starts with $-b$: when $b = -4$, $-b = 4$.",
    },
    {
      name: "Dividing only part",
      text: "In the formula, $2a$ divides the whole top. $\\frac{4 \\pm 2\\sqrt{5}}{2}$ is $2 \\pm \\sqrt{5}$, not $4 \\pm \\sqrt{5}$.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Click the x-axis dots",
    steps: [
      "Move every term to one side, then graph that side as $y = \\ldots$",
      "Click the curve. The gray dots on the x-axis are the solutions.",
      "Type each radical choice and match all the digits, not just the first two.",
    ],
    type: ["y = x^2 - 4x - 1", "2 + sqrt(5)"],
    note: "The right dot reads (4.23607, 0), and $2 + \\sqrt{5}$ also shows 4.23607. When it factors with small numbers, like $x^2 - 5x + 6 = 0$, by hand is faster.",
  },
  quiz: [
    {
      text: "What is the smaller solution of $x^2 + 2x - 4 = 0$?",
      choices: ["$-2 - \\sqrt{5}$", "$-1 - \\sqrt{5}$", "$1 - \\sqrt{5}$", "$-1 + \\sqrt{5}$"],
      right: 1,
      why: "It does not factor, so use the formula. The number under the root is $4 + 16 = 20$, so $x = \\frac{-2 \\pm 2\\sqrt{5}}{2} = -1 \\pm \\sqrt{5}$, and the smaller one is $-1 - \\sqrt{5}$. The tempting $-2 - \\sqrt{5}$ is the **Dividing only part** trap: the 2 must divide the $-2$ too. $1 - \\sqrt{5}$ is a Sign slip that starts the top with $b$ instead of $-b$. $-1 + \\sqrt{5}$ is the larger solution.",
      subject: "math",
    },
    {
      text: "What should you do first to solve $x(x - 5) = 14$?",
      choices: [
        "Set $x = 14$ and $x - 5 = 14$.",
        "Divide both sides by $x$.",
        "Expand and subtract 14 to get $x^2 - 5x - 14 = 0$.",
        "Take the square root of both sides.",
      ],
      right: 2,
      why: "Factors only help when the other side is 0, so expand and move 14 over: $x^2 - 5x - 14 = 0$, which factors as $(x - 7)(x + 2) = 0$, giving 7 and $-2$. Setting each factor equal to 14 is the **Not set to zero** trap: $x = 14$ gives $14 \\cdot 9 = 126$. Dividing by $x$ leaves $x - 5 = \\frac{14}{x}$, with $x$ in the bottom of a fraction, which is no easier to solve. The left side is not a perfect square, so a square root does not help.",
      subject: "math",
    },
    {
      text: "Ana solved $x^2 + 12 = 7x$. Step 1: $x^2 - 7x + 12 = 0$. Step 2: $(x - 3)(x - 4) = 0$. Step 3: $x - 3 = 0$ or $x - 4 = 0$. Step 4: $x = -3$ or $x = -4$. Where is the first mistake?",
      choices: ["Step 1", "Step 2", "Step 3", "Step 4"],
      right: 3,
      why: "Steps 1 to 3 are right: $-3$ and $-4$ multiply to 12 and add to $-7$, and each factor is set to 0. Step 4 is a Sign slip: $x - 3 = 0$ means $x = 3$, and $x - 4 = 0$ means $x = 4$. Check: $3^2 + 12 = 21 = 7(3)$. Step 1 correctly subtracts $7x$, and Step 2 is the right factoring, even though it may look as if the signs should match the answers.",
      subject: "math",
    },
    {
      text: "One solution to $x^2 + 6x + 2 = 0$ can be written as $-3 + \\sqrt{k}$, where $k$ is a constant. What is the value of $k$?",
      choices: ["$7$", "$11$", "$28$", "$34$"],
      right: 0,
      why: "The formula gives $x = \\frac{-6 \\pm \\sqrt{36 - 8}}{2} = \\frac{-6 \\pm \\sqrt{28}}{2}$. Since $\\sqrt{28} = 2\\sqrt{7}$, that is $-3 \\pm \\sqrt{7}$, so $k = 7$. The tempting 28 is the **Dividing only part** trap: the 2 has to divide the root too. 34 finds $36 - 2$ under the root and leaves out the 4 in $4ac$. 11 adds 9 and 2 instead of subtracting.",
      subject: "math",
    },
    {
      text: "The length of a rectangular poster is 4 inches less than twice its width. The area of the poster is 96 square inches. What is the length of the poster, in inches?",
      choices: ["$6$", "$8$", "$12$", "$16$"],
      right: 2,
      why: "Let $w$ be the width. The length is $2w - 4$, so $w(2w - 4) = 96$. Make one side 0 and divide by 2: $w^2 - 2w - 48 = 0$, so $(w - 8)(w + 6) = 0$ and $w = 8$. The length is $2(8) - 4 = 12$, and $8 \\cdot 12 = 96$. The tempting 8 is the width, not the length. 16 is twice the width and forgets the 4 inches less. 6 is a Sign slip: $w + 6 = 0$ gives $-6$, which cannot be a width.",
      subject: "math",
    },
  ],
};

export default lesson;
