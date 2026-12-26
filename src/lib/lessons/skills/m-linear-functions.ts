import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-linear-functions",
  spot: "A finished rule such as $f(x) = 3x + 2$ or $y = 4x - 7$, often with a story, and a question about $f(5)$ or about the $x$ that makes $f(x) = 20$.",
  rules: [
    "$f(\\text{input}) = \\text{output}$",
    "$f(x)$ is another way to write $y$",
    "$f(3) = 11$: the point $(3, 11)$",
  ],
  figure: {
    kind: "machine",
    rule: "$f(x) = 3x + 2$",
    pairs: [
      ["0", "2"],
      ["1", "5"],
      ["4", "14"],
    ],
  },
  strategy: {
    name: "Input or output?",
    steps: [
      "Ask what the number is: an input, inside the parentheses, or an output, what $f$ equals.",
      "Input: put it in for every $x$, in parentheses, and work it out.",
      "Output: set the rule equal to it and solve for $x$.",
      "In a story, say it in words: input, then output, with units.",
    ],
  },
  tries: [
    {
      text: "For $h(x) = -5x + 8$, what is $h(-2)$?",
      choices: ["$1$", "$-2$", "$18$", "$2$"],
      right: 2,
      why: "Replace $x$ with $(-2)$: $h(-2) = -5(-2) + 8 = 10 + 8 = 18$. A negative times a negative is positive. 1 is the **Missing parentheses** trap: $-5 - 2 + 8$.",
      twin: {
        text: "For $g(x) = -4x + 3$, what is $g(-5)$?",
        choices: ["$23$", "$-6$", "$-17$", "$2$"],
        right: 0,
        why: "Replace $x$ with $(-5)$: $g(-5) = -4(-5) + 3 = 20 + 3 = 23$. A negative times a negative is positive. $-6$ is the **Missing parentheses** trap: $-4 - 5 + 3$.",
      },
    },
    {
      text: "A plumber's charge, in dollars, for $h$ hours of work is $C(h) = 40h + 60$. If $C(k) = 260$, what is the value of $k$?",
      choices: ["$10460$", "$8$", "$6.5$", "$5$"],
      right: 3,
      why: "260 is what $C$ equals, so it is an output. Set $40k + 60 = 260$, subtract 60 to get $40k = 200$, and divide: $k = 5$. 10460 is the **Input for output** trap: it works out $C(260)$.",
      twin: {
        text: "A phone plan's cost, in dollars, for $g$ gigabytes of data is $P(g) = 4g + 12$. If $P(k) = 48$, what is the value of $k$?",
        choices: ["$204$", "$9$", "$15$", "$12$"],
        right: 1,
        why: "48 is what $P$ equals, so it is an output. Set $4k + 12 = 48$, subtract 12 to get $4k = 36$, and divide: $k = 9$. 204 is the **Input for output** trap: it works out $P(48)$.",
      },
    },
  ],
  traps: [
    {
      name: "Input for output",
      text: "If $F(k) = 29$, then 29 is an output. Working out $F(29)$ answers a different question. Look at where the number sits: inside the parentheses, or after the equals sign.",
    },
    {
      name: "Missing parentheses",
      text: "Put a negative input in parentheses. For $g(x) = -3x + 10$, $g(-4)$ is $-3(-4) + 10 = 22$, not $-3 - 4 + 10 = 3$.",
    },
    {
      name: "Adding it outside",
      text: "If $f(x) = 4x + 1$, then $f(x + 3)$ is $4(x + 3) + 1$, which is $4x + 13$. The answer is not $4x + 1 + 3$. The whole input goes where $x$ was.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Define it once",
    steps: [
      "Define the function on its own line first, or the calculator reads f(6) as f times 6.",
      "For an input, type f of that number: f(6) shows 19.",
      "For an output, graph $y =$ that number and click where it crosses $f$. Zoom out if needed.",
    ],
    type: ["f(x)=2.5x+4", "f(6)", "y=29"],
    note: "The crossing is $(10, 29)$. Working out $f$ of a number is quick by hand. The graph helps most when you solve backward with decimals.",
  },
  quiz: [
    {
      text: "A gym charges $C(v) = 8v + 20$ dollars for $v$ visits in a month. If $C(n) = 100$, what is the value of $n$?",
      choices: ["$10$", "$12.5$", "$15$", "$820$"],
      right: 0,
      why: "100 is what $C$ equals, so it is an output. Set $8n + 20 = 100$: then $8n = 80$ and $n = 10$. The tempting 820 is the **Input for output** trap: it works out $C(100)$. 15 adds the 20 instead of subtracting it, then divides 120 by 8. 12.5 divides 100 by 8 and forgets the 20 dollar start.",
      subject: "math",
    },
    {
      text: "For $f(x) = 7x - 4$, you are told that $f(a) = 31$. What should you do first to find $a$?",
      choices: [
        "Put 31 in for $x$: $7(31) - 4$.",
        "Set the rule equal to 31: $7a - 4 = 31$.",
        "Subtract 4 from 31.",
        "Divide 31 by 7.",
      ],
      right: 1,
      why: "31 is what $f$ equals, so it is an output. Set $7a - 4 = 31$; then $7a = 35$ and $a = 5$. Putting 31 in for $x$ is the **Input for output** trap: it finds $f(31) = 213$. Subtracting 4 from 31 undoes the $-4$ the wrong way, since you need to add 4. Dividing 31 by 7 skips the $-4$ entirely.",
      subject: "math",
    },
    {
      text: "Rosa works out $p(-5)$ for $p(x) = -2x + 1$. She writes $-2 - 5 + 1 = -6$. What is wrong?",
      choices: [
        "Nothing is wrong; $p(-5) = -6$.",
        "She should solve $-2x + 1 = -5$, so the answer is 3.",
        "She left out the parentheses; $-2(-5) + 1 = 11$.",
        "She should subtract the 1, so the answer is $-8$.",
      ],
      right: 2,
      why: "This is the **Missing parentheses** trap. The input replaces $x$, so $-2x$ becomes $-2(-5)$, which is $+10$. Then $10 + 1 = 11$. Rosa wrote $-2 - 5$, which subtracts instead of multiplying. Solving $-2x + 1 = -5$ is the **Input for output** trap: $-5$ sits inside the parentheses, so it is an input. The rule adds 1, so there is no reason to subtract it.",
      subject: "math",
    },
    {
      text: "For $f(x) = 3x + 5$, which question asks you to solve an equation instead of plugging in a number?",
      choices: [
        "What is $f(4)$?",
        "What is $f(0)$?",
        "For what value of $x$ is $f(x) = 4$?",
        "What is $f(-4)$?",
      ],
      right: 2,
      why: "In $f(x) = 4$, the 4 is what $f$ equals, an output. So you set $3x + 5 = 4$ and solve: $x = -\\frac{1}{3}$. In $f(4)$, $f(0)$ and $f(-4)$, the number sits inside the parentheses, so it is an input: plug it in. Treating $f(4)$ as $3x + 5 = 4$ is the **Input for output** trap.",
      subject: "math",
    },
    {
      text: "For $f(x) = 5x - 2$, which expression is equal to $f(x + 3)$?",
      choices: ["$5x + 1$", "$5x + 17$", "$8x - 2$", "$5x + 13$"],
      right: 3,
      why: "The whole input, $x + 3$, goes in for $x$: $5(x + 3) - 2 = 5x + 15 - 2 = 5x + 13$. The tempting $5x + 1$ is the **Adding it outside** trap: it is $f(x) + 3$. $5x + 17$ adds the 2 instead of subtracting it. $8x - 2$ adds the 3 to the 5, but the 5 multiplies the input and never changes.",
      subject: "math",
    },
  ],
};

export default lesson;
