import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-number-of-solutions",
  spot: "The words no solution, exactly one solution or infinitely many solutions, about one equation or a system of two, often with a constant like $k$ or $a$.",
  rules: [
    "Different $x$ coefficients: one",
    "Same $x$, different constants: none",
    "Same $x$, same constants: infinitely many",
    "System: parallel lines, none. Same line, infinitely many",
  ],
  figure: {
    kind: "plane",
    x: [-5, 5],
    y: [-5, 7],
    draw: [
      { line: [2, 1], label: "y = 2x + 1", tone: "blue" },
      { line: [2, -3], label: "same slope: none", tone: "red", dashed: true },
      { line: [-1, 4], label: "new slope: one", tone: "green" },
      { point: [1, 3], label: "(1, 3)", tone: "green" },
    ],
  },
  strategy: {
    name: "Simplify, then compare",
    steps: [
      "Distribute and combine so each side reads $ax + b$.",
      "Compare the $x$ coefficients. Different means exactly one solution.",
      "If they match, compare the constants: different means none, the same means infinitely many.",
      "For a system, multiply one equation until the $x$ parts match. Then compare the $y$ parts and the numbers.",
      "For a constant like $k$, set equal the parts that have to match.",
    ],
  },
  tries: [
    {
      text: "How many solutions does $2(3x - 1) + 4 = 6x + 5$ have?",
      choices: ["Zero", "Exactly one", "Exactly two", "Infinitely many"],
      right: 0,
      why: "Distribute and combine: the left side is $6x - 2 + 4 = 6x + 2$. The $x$ terms match, but 2 and 5 do not, so no $x$ works. Infinitely many is the **True versus false** trap: $2 = 5$ is false, so there are none.",
      twin: {
        text: "How many solutions does $5x - 2(x - 4) = 3x + 8$ have?",
        choices: ["Zero", "Exactly one", "Exactly two", "Infinitely many"],
        right: 3,
        why: "Distribute and combine: the left side is $5x - 2x + 8 = 3x + 8$, the same as the right. Every $x$ works. Zero is the **True versus false** trap: $8 = 8$ is true, so there are infinitely many.",
      },
    },
    {
      text: "In the equation $4(x - 1) + 2x = ax + 7$, $a$ is a constant. The equation has no solution. What is the value of $a$?",
      choices: ["$4$", "$6$", "$11$", "$-6$"],
      right: 1,
      why: "Distribute and combine: $6x - 4 = ax + 7$. No solution needs the same $x$ coefficient on both sides, so $a = 6$, and the constants $-4$ and 7 differ. 4 is the **Comparing too early** trap: it skips distributing and combining.",
      twin: {
        text: "In the equation $3(2x + 1) - x = ax - 5$, $a$ is a constant. The equation has no solution. What is the value of $a$?",
        choices: ["$6$", "$2$", "$5$", "$-8$"],
        right: 2,
        why: "Distribute and combine: $6x + 3 - x = 5x + 3$, so $5x + 3 = ax - 5$. No solution needs the same $x$ coefficient on both sides, so $a = 5$. 6 is the **Comparing too early** trap: it forgets the $-x$.",
      },
    },
    {
      text: "For what value of $k$ does the system $2x + ky = 5$ and $4x + 6y = 9$ have no solution?",
      choices: ["$6$", "$12$", "$3$", "$1.5$"],
      right: 2,
      why: "No solution means the $x$ and $y$ parts match while the right sides differ. Halve the second equation so its $x$ term is $2x$: $2x + 3y = 4.5$. So $k = 3$, and 5 and 4.5 differ. 6 skips the halving.",
      twin: {
        text: "For what value of $k$ does the system $kx + 5y = 4$ and $9x + 15y = 6$ have no solution?",
        choices: ["$3$", "$9$", "$27$", "$1$"],
        right: 0,
        why: "No solution means the $x$ and $y$ parts match while the right sides differ. Divide the second equation by 3 so its $y$ term is $5y$: $3x + 5y = 2$. So $k = 3$, and 4 and 2 differ. 9 skips the dividing.",
      },
    },
  ],
  traps: [
    {
      name: "Comparing too early",
      text: "In $2(3x - 5) + 4 = 6x - 6$, the 2 and the 6 look different, but the left side is really $6x - 6$. Distribute and combine before you compare.",
    },
    {
      name: "True versus false",
      text: "When the $x$ terms cancel, look at what is left. A true line like $8 = 8$ means infinitely many. A false line like $10 = 4$ means none. Do not mix them up.",
    },
    {
      name: "Zero is a solution",
      text: "Getting $x = 0$ is not the same as no solution. $x = 0$ is one number that works, so there is exactly one solution.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Count the crossings",
    steps: [
      "Type each side as its own $y =$ line. For a system, type both equations as given.",
      "One crossing means one solution. Lines that never meet mean none. One line hiding the other means infinitely many.",
      "For a constant like $k$, add the slider, widen its range, and drag until the lines merge or turn parallel.",
    ],
    type: ["y=4(x-3)+2x", "y=6x+k"],
    note: "Here the lines merge only at $k = -12$, outside the slider's starting range. By hand it is faster: $6x - 12 = 6x + k$, so $k = -12$. Nearly parallel lines can fool the eye, so compare slopes.",
  },
  quiz: [
    {
      text: "Which equation has exactly one solution?",
      choices: [
        "$4(x + 1) = 4x + 4$",
        "$4(x + 1) = 4x + 1$",
        "$4(x + 1) = x + 4$",
        "$4x + 1 = 1 + 4x$",
      ],
      right: 2,
      why: "Compare $x$ coefficients after distributing. In $4(x + 1) = x + 4$, the left is $4x + 4$ and the right is $x + 4$: 4 and 1 differ, so there is exactly one solution, $x = 0$. Do not fall for Zero is a solution: $x = 0$ counts. $4(x + 1) = 4x + 4$ and $4x + 1 = 1 + 4x$ have the same sides, so infinitely many. $4(x + 1) = 4x + 1$ has matching $x$ terms and different constants, so none.",
      subject: "math",
    },
    {
      text: "Which system has infinitely many solutions?",
      choices: [
        "$x + 2y = 6$ and $3x + 6y = 18$",
        "$x + 2y = 6$ and $3x + 6y = 12$",
        "$x + 2y = 6$ and $2x + y = 6$",
        "$x + 2y = 6$ and $x - 2y = 6$",
      ],
      right: 0,
      why: "Line the equations up and compare. Tripling $x + 2y = 6$ gives $3x + 6y = 18$, exactly the second equation, so both are the same line and every point on it works. $3x + 6y = 12$ matches the $x$ and $y$ parts but not the number, so those lines are parallel with no solution. $2x + y = 6$ and $x - 2y = 6$ each have a slope different from the first line, so each of those systems has exactly one solution.",
      subject: "math",
    },
    {
      text: "For what value of $k$ does the system $2x - 5y = 4$ and $kx - 15y = 9$ have no solution?",
      choices: ["$2$", "$3$", "$6$", "$12$"],
      right: 2,
      why: "No solution means the $x$ and $y$ parts match while the numbers differ. To turn $-5y$ into $-15y$, triple the first equation: $6x - 15y = 12$. So $k = 6$, and the numbers 12 and 9 differ, so the lines are parallel. 2 matches the first equation before scaling it. 3 is the scale factor, not $k$. 12 is the tripled number on the right, not the $x$ coefficient.",
      subject: "math",
    },
    {
      text: "In the equation $a(3x - 2) + 5x = 11x + b$, $a$ and $b$ are constants. The equation has infinitely many solutions. What is the value of $b$?",
      choices: ["$-4$", "$-2$", "$2$", "$4$"],
      right: 0,
      why: "Simplify the left: $(3a + 5)x - 2a$. Infinitely many solutions means both parts match. The $x$ parts give $3a + 5 = 11$, so $a = 2$. The constants give $b = -2a = -4$. The tempting 2 is the value of $a$, not $b$. $-2$ is the **Comparing too early** trap: it reads the $-2$ inside the parentheses without multiplying by $a$. 4 drops the minus sign.",
      subject: "math",
    },
    {
      text: "The system $\\frac{1}{2}x + \\frac{1}{3}y = 4$ and $ax + 2y = c$ has infinitely many solutions, where $a$ and $c$ are constants. What is the value of $a + c$?",
      choices: ["$3$", "$7$", "$24$", "$27$"],
      right: 3,
      why: "Infinitely many solutions means both equations are the same line. Multiply the first equation by 6 so its $y$ part becomes $2y$: $3x + 2y = 24$. So $a = 3$ and $c = 24$, and $a + c = 27$. 7 multiplies the left side by 6 but leaves the 4 as it was. 3 is only $a$, and 24 is only $c$.",
      subject: "math",
    },
  ],
};

export default lesson;
