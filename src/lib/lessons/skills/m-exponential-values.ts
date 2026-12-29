import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-exponential-values",
  spot: "A rule with $x$ in the exponent is given, like $f(x) = 3(2)^x + 4$. The question asks for an output, an input, the y-intercept, a value the graph never reaches, or the form that shows a value as a number.",
  rules: [
    "Power first, then multiply, then add",
    "$b^0 = 1$",
    "$b^{-n} = \\frac{1}{b^n}$",
    "$y = a \\cdot b^x + k$: y-intercept $a + k$",
  ],
  figure: {
    kind: "plane",
    x: [-2, 7],
    y: [-1, 13],
    draw: [
      { line: [0, 0], label: "never reaches 0", tone: "red", dashed: true },
      { exp: [8, 0.5], label: "f(x)", tone: "warm" },
      { point: [0, 8], label: "(0, 8)", tone: "gold" },
      { point: [2, 2], label: "(2, 2)", tone: "green" },
    ],
  },
  strategy: {
    name: "Put the number in",
    steps: [
      "Ask what is given: the input $x$, or the output $f(x)$.",
      "Input given: work out the power, multiply by the number in front, then add the last number.",
      "Output given: get the power alone, then find the exponent that gives that number.",
      "The y-intercept is the output at $x = 0$, where the power is 1.",
      "Which form shows a value? Look for the form whose exponent is 0 at that $x$. For $x \\ge 0$, a growing function is least at $x = 0$, and a shrinking one is greatest at $x = 0$.",
    ],
  },
  tries: [
    {
      text: "The function $f$ is defined by $f(x) = 7(2)^x - 5$. What is the value of $f(3)$?",
      choices: ["$21$", "$37$", "$51$", "$2{,}739$"],
      right: 2,
      why: "The power comes first: $2^3 = 8$. Then $7 \\cdot 8 = 56$, and $56 - 5 = 51$. 2,739 is the **Multiplying before the power** trap: it finds $14^3 - 5$. 37 takes $2^3$ for 6. 21 subtracts the 5 before it multiplies by 7.",
      twin: {
        text: "The function $f$ is defined by $f(x) = 4(3)^x + 6$. What is the value of $f(2)$?",
        choices: ["$42$", "$30$", "$60$", "$150$"],
        right: 0,
        why: "The power comes first: $3^2 = 9$. Then $4 \\cdot 9 = 36$, and $36 + 6 = 42$. 150 is the **Multiplying before the power** trap: it finds $12^2 + 6$. 30 takes $3^2$ for 6. 60 adds the 6 before it multiplies by 4.",
      },
    },
    {
      text: "What is the y-intercept of the graph of $y = 5(3)^x - 8$ in the $xy$-plane?",
      choices: ["$(0, 5)$", "$(0, -3)$", "$(0, -8)$", "$(0, 7)$"],
      right: 1,
      why: "Put 0 in for $x$. $3^0 = 1$, so $y = 5 \\cdot 1 - 8 = -3$. $(0, 5)$ is the **Front number as intercept** trap: the $-8$ still counts. $(0, -8)$ takes $3^0$ for 0. $(0, 7)$ takes $3^0$ for 3.",
      twin: {
        text: "What is the y-intercept of the graph of $y = 2(6)^x + 9$ in the $xy$-plane?",
        choices: ["$(0, 2)$", "$(0, 9)$", "$(0, 21)$", "$(0, 11)$"],
        right: 3,
        why: "Put 0 in for $x$. $6^0 = 1$, so $y = 2 \\cdot 1 + 9 = 11$. $(0, 2)$ is the **Front number as intercept** trap: the 9 still counts. $(0, 9)$ takes $6^0$ for 0. $(0, 21)$ takes $6^0$ for 6.",
      },
    },
    {
      text: "The function $h$ is defined by $h(x) = 3(2)^x + 10$. For what value of $x$ is $h(x) = 106$?",
      choices: ["$32$", "$16$", "$48$", "$5$"],
      right: 3,
      why: "Get the power alone: $3(2)^x = 96$, so $2^x = 32$. Five 2s multiply to 32, so $x = 5$. 32 is the power itself, not the exponent. 16 divides 32 by 2. 48 divides 96 by 2 and leaves out the 3.",
      twin: {
        text: "The function $h$ is defined by $h(x) = 2(5)^x - 50$. For what value of $x$ is $h(x) = 200$?",
        choices: ["$25$", "$3$", "$75$", "$125$"],
        right: 1,
        why: "Get the power alone: $2(5)^x = 250$, so $5^x = 125$. Three 5s multiply to 125, so $x = 3$. 125 is the power itself, not the exponent. 25 divides 125 by 5. 75 subtracts the 50 instead of adding it, then divides by 2.",
      },
    },
  ],
  traps: [
    {
      name: "Multiplying before the power",
      text: "In $3(2)^x$, the exponent belongs to the 2 only. $3(2)^5$ is $3 \\cdot 32 = 96$, not $6^5$.",
    },
    {
      name: "Front number as intercept",
      text: "The number in front is the y-intercept only when nothing is added at the end and the exponent is 0 at $x = 0$. $y = 5(3)^x - 8$ crosses the y-axis at $-3$, not at 5.",
    },
    {
      name: "Zero power as zero",
      text: "$3^0$ is 1. It is not 0, and it is not 3.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Define f, then ask",
    steps: [
      "Type the rule with $f(x) =$ in front.",
      "For an output, type f and the input. For the y-intercept, type f(0).",
      "For an input, type y = and the output on a new line. Click the crossing and read its x-value.",
    ],
    type: ["f(x) = 3(2)^x + 10", "f(0)", "y = 106"],
    note: "f(0) shows 13. The graphs cross at (5, 106), so zoom out or change the window until you see 106 on the y-axis.",
  },
  quiz: [
    {
      text: "The function $p(t) = 4{,}500(1.02)^t$ gives the estimated population of a town $t$ years after 2015. What was the estimated population in 2015?",
      choices: ["$90$", "$2{,}015$", "$4{,}500$", "$4{,}590$"],
      right: 2,
      why: "In 2015, $t = 0$. $(1.02)^0 = 1$, so the population is $4{,}500 \\cdot 1 = 4{,}500$. The tempting 4,590 is the population one year later: it takes $(1.02)^0$ for 1.02. 90 is 2% of 4,500, the growth in the first year. 2,015 is the year, not a number of people.",
      subject: "math",
    },
    {
      text: "What is the y-intercept of the graph of $y = 4(5)^{x + 1}$ in the $xy$-plane?",
      choices: ["$(0, 20)$", "$(0, 4)$", "$(0, 5)$", "$(0, 9)$"],
      right: 0,
      why: "Put 0 in for $x$. The exponent is $0 + 1 = 1$, so $y = 4 \\cdot 5^1 = 20$. The tempting $(0, 4)$ is the **Front number as intercept** trap: 4 is the value where the exponent is 0, and that is at $x = -1$. $(0, 5)$ leaves out the 4. $(0, 9)$ adds 4 and 5 instead of multiplying them.",
      subject: "math",
    },
    {
      text: "The function $f$ is defined by $f(x) = 250(0.6)^x + 40$. For every value of $x$, $f(x)$ is greater than $k$, where $k$ is a constant. What is the greatest possible value of $k$?",
      choices: ["$0$", "$40$", "$250$", "$290$"],
      right: 1,
      why: "$250(0.6)^x$ gets closer and closer to 0 but is always positive. With 40 added, $f(x)$ gets closer and closer to 40 but is always greater. So the greatest $k$ is 40. 0 is less than every output too, but 40 is greater than 0 and still works. 290 is $f(0)$, and $f(1) = 190$ is less than that. 250 is the number in front, and $f(1)$ is less than 250 too.",
      subject: "math",
    },
    {
      text: "Each equation defines the same function $f$. Which one shows the value of $f(1)$ as the number in front?",
      choices: [
        "$f(x) = 50(1.2)^x$",
        "$f(x) = 50(1.44)^{\\frac{x}{2}}$",
        "$f(x) = 72(1.2)^{x - 2}$",
        "$f(x) = 60(1.2)^{x - 1}$",
      ],
      right: 3,
      why: "The number in front is the output where the exponent is 0. In $60(1.2)^{x - 1}$ the exponent is 0 at $x = 1$, so $f(1) = 60$. Check: $50 \\cdot 1.2 = 60$. The two forms with 50 have the exponent 0 at $x = 0$, so they show $f(0)$. $72(1.2)^{x - 2}$ has the exponent 0 at $x = 2$, so 72 is $f(2)$.",
      subject: "math",
    },
    {
      text: "The function $g$ is defined by $g(x) = b(a)^x$, where $a$ and $b$ are positive constants. If $g(0) = 12$ and $g(2) = 108$, what is the value of $g(3)$?",
      choices: ["$156$", "$324$", "$216$", "$972$"],
      right: 1,
      why: "At $x = 0$ the power is 1, so $b = 12$. Then $12a^2 = 108$, so $a^2 = 9$ and $a = 3$. One more step multiplies by 3: $g(3) = 108 \\cdot 3 = 324$. The tempting 156 adds 48 for each step, as a line would. 972 multiplies by $a^2 = 9$ instead of 3. 216 doubles 108.",
      subject: "math",
    },
  ],
};

export default lesson;
