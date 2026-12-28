import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-absolute-value",
  spot: "Bars around an expression, like $|x - 3|$. The question asks for the solutions, their sum, how many there are, or the value of a function with bars in its rule.",
  rules: [
    "$|A| = n$: $A = n$ or $A = -n$",
    "$|A| = 0$: one solution",
    "$|A|$ is never negative",
    "$|A| < n$: $-n < A < n$",
  ],
  figure: {
    kind: "numberLine",
    from: -3,
    to: 7,
    points: [
      { at: -1, label: "−1", tone: "green" },
      { at: 2, label: "2", open: true, tone: "ink" },
      { at: 5, label: "5", tone: "green" },
    ],
    span: { from: -1, to: 5, tone: "gold" },
  },
  strategy: {
    name: "Bars alone, then two",
    steps: [
      "Get the bars alone on one side.",
      "Look at the other side. A negative number means no solution, and 0 means exactly one.",
      "A positive number: write two equations. The inside equals the number, or the inside equals its opposite.",
      "Solve both, then answer what is asked: one solution, or the sum of the two.",
    ],
  },
  tries: [
    {
      text: "What is the sum of the solutions to $|x - 9| = 14$?",
      choices: ["$23$", "$-5$", "$18$", "$28$"],
      right: 2,
      why: "Write two equations. $x - 9 = 14$ gives $x = 23$, and $x - 9 = -14$ gives $x = -5$. The sum is $23 + (-5) = 18$. 23 is the **Only one equation** trap: it is one solution, not the sum. 28 adds 23 and 5 and loses the minus sign.",
      twin: {
        text: "What is the sum of the solutions to $|x - 4| = 10$?",
        choices: ["$8$", "$14$", "$-6$", "$20$"],
        right: 0,
        why: "Write two equations. $x - 4 = 10$ gives $x = 14$, and $x - 4 = -10$ gives $x = -6$. The sum is $14 + (-6) = 8$. 14 is the **Only one equation** trap: it is one solution, not the sum. 20 adds 14 and 6 and loses the minus sign.",
      },
    },
    {
      text: "The function $f$ is defined by $f(x) = 4|x - 6| - 9$. What is the value of $f(2)$?",
      choices: ["$-25$", "$7$", "$23$", "$25$"],
      right: 1,
      why: "The inside is $2 - 6 = -4$, and $|-4| = 4$. So $f(2) = 4 \\cdot 4 - 9 = 7$. $-25$ keeps the minus sign on the 4. 23 turns $x - 6$ into $x + 6$. 25 adds the 9.",
      twin: {
        text: "The function $f$ is defined by $f(x) = 5|x - 3| + 2$. What is the value of $f(-1)$?",
        choices: ["$-18$", "$12$", "$20$", "$22$"],
        right: 3,
        why: "The inside is $-1 - 3 = -4$, and $|-4| = 4$. So $f(-1) = 5 \\cdot 4 + 2 = 22$. $-18$ keeps the minus sign on the 4. 12 finds $-1 + 3 = 2$ for the inside. 20 leaves out the 2.",
      },
    },
    {
      text: "How many solutions does the equation $3|x + 2| + 15 = 6$ have?",
      choices: ["Zero", "Exactly one", "Exactly two", "Infinitely many"],
      right: 0,
      why: "Get the bars alone: subtract 15, then divide by 3, and $|x + 2| = -3$. An absolute value is never negative, so there is no solution. Exactly two is the **Ignoring the sign** trap: two equations work only when the bars equal a positive number.",
      twin: {
        text: "How many solutions does the equation $5|x - 1| - 20 = -20$ have?",
        choices: ["Zero", "Exactly one", "Exactly two", "Infinitely many"],
        right: 1,
        why: "Get the bars alone: add 20, then divide by 5, and $|x - 1| = 0$. Only an inside of 0 has the absolute value 0, so $x = 1$ is the one solution. Zero is the **Ignoring the sign** trap: the $-20$ is negative, but the bars alone equal 0, not a negative number.",
      },
    },
  ],
  traps: [
    {
      name: "Only one equation",
      text: "$|x - 9| = 14$ is true for 23 and for $-5$. Stopping at 23 loses half of the solutions, and 23 is often one of the choices.",
    },
    {
      name: "Splitting too soon",
      text: "Get the bars alone first. From $4|x - 3| + 2 = 14$ you cannot write $4(x - 3) + 2 = -14$. Subtract 2, divide by 4, and then write two equations.",
    },
    {
      name: "Ignoring the sign",
      text: "Look at the number across from the bars once the bars are alone. $|x + 2| = -3$ has no solution. $|x + 2| = 0$ has exactly one.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Count where they cross",
    steps: [
      "Type the left side as one graph and the right side as another. For the bars, type abs and parentheses.",
      "Click each crossing. Its x-value is a solution.",
      "No crossing means no solution. Zoom out before you decide.",
    ],
    type: ["y = 4abs(x - 3) + 2", "y = 14"],
    note: "The graphs cross at (0, 14) and (6, 14), so the solutions are 0 and 6. When the bars are already alone, two short equations by hand are just as fast.",
  },
  quiz: [
    {
      text: "What is the positive solution to $|x + 12| = 30$?",
      choices: ["$18$", "$30$", "$42$", "$60$"],
      right: 0,
      why: "The inside is 30 or $-30$. $x + 12 = 30$ gives $x = 18$, and $x + 12 = -30$ gives $x = -42$. The positive solution is 18. The tempting 42 drops the minus sign of the other solution. 30 is the value of the bars, not $x$. 60 adds 18 and 42.",
      subject: "math",
    },
    {
      text: "What should you do first to solve $2|x - 5| + 7 = 19$?",
      choices: [
        "Write $2(x - 5) + 7 = 19$ and $2(x - 5) + 7 = -19$.",
        "Add 5 to both sides.",
        "Change $-5$ to 5 and remove the bars.",
        "Subtract 7 from both sides.",
      ],
      right: 3,
      why: "Get the bars alone first: subtract 7 to get $2|x - 5| = 12$, then divide by 2 to get $|x - 5| = 6$. That gives $x = 11$ and $x = -1$. Writing two equations right away is the **Splitting too soon** trap: the opposite sign belongs only to what the bars equal. The 5 is inside the bars, so adding 5 to both sides does not remove it. Changing a sign inside the bars changes the equation.",
      subject: "math",
    },
    {
      text: "Mia solved $|x - 8| = 3$ and wrote $x = 11$ and $x = -11$. What is her mistake?",
      choices: [
        "An equation with bars has only one solution, $x = 11$.",
        "The second equation is $x - 8 = -3$, so the second solution is $x = 5$.",
        "The second equation is $x + 8 = 3$, so the second solution is $x = -5$.",
        "The equation has no solution, because 8 is greater than 3.",
      ],
      right: 1,
      why: "The inside equals 3 or $-3$. $x - 8 = 3$ gives 11, and $x - 8 = -3$ gives 5. Mia changed the sign of her answer instead of the sign of the 3: at $x = -11$ the left side is $|-19| = 19$. Keeping only 11 is the **Only one equation** trap. $x + 8 = 3$ changes the inside, and at $x = -5$ the left side is 13. The bars equal 3, a positive number, so there are two solutions.",
      subject: "math",
    },
    {
      text: "In the equation $|2x + 6| - 4 = k$, $k$ is a constant. The equation has exactly one solution. What is the value of $k$?",
      choices: ["$-3$", "$0$", "$-4$", "$4$"],
      right: 2,
      why: "Exactly one solution means the bars, alone, equal 0. Add 4: $|2x + 6| = k + 4$, so $k + 4 = 0$ and $k = -4$. The tempting 0 forgets the 4: with $k = 0$, $|2x + 6| = 4$ has two solutions. $-3$ is the solution $x$, not $k$. 4 has the wrong sign: $|2x + 6| = 8$ has two solutions.",
      subject: "math",
    },
    {
      text: "Which describes all solutions to $|x + 1| > 4$?",
      choices: ["$-5 < x < 3$", "$x < -5$ or $x > 3$", "$x > 3$", "$x < -3$ or $x > 5$"],
      right: 1,
      why: "The inside is more than 4 away from 0: $x + 1 > 4$ or $x + 1 < -4$. So $x > 3$ or $x < -5$. $-5 < x < 3$ is where the bars are less than 4: at $x = 0$ they equal 1. $x > 3$ is the **Only one equation** trap: $-10$ works too, since $|-9| = 9$. $x < -3$ or $x > 5$ adds 1 instead of subtracting it.",
      subject: "math",
    },
  ],
};

export default lesson;
