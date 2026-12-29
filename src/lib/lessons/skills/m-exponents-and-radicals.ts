import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-exponents-and-radicals",
  spot: "Powers, roots, fractional exponents or fractions with $x$ on the bottom, usually with the words which expression is equivalent and a range like $x > 0$.",
  rules: [
    "$x^a \\cdot x^b = x^{a + b}$",
    "$\\frac{x^a}{x^b} = x^{a - b}$",
    "$(x^a)^b = x^{ab}$",
    "$x^{\\frac{m}{n}} = \\sqrt[n]{x^m}$",
    "$x^{-a} = \\frac{1}{x^a}$",
    "Fractions: cancel factors, never terms",
  ],
  figure: {
    kind: "tape",
    bars: [
      {
        label: "x³ · x²",
        parts: [
          { n: 3, label: "x · x · x", tone: "blue" },
          { n: 2, label: "x · x", tone: "warm" },
        ],
      },
      { label: "x⁵", parts: [{ n: 5, label: "x · x · x · x · x", tone: "green" }] },
    ],
    note: "3 factors + 2 factors = 5 factors",
  },
  strategy: {
    name: "One base, then rules",
    steps: [
      "Rewrite every root as a fractional exponent, so each factor is a power of the same base.",
      "Multiply: add exponents. Divide: subtract. Power of a power: multiply.",
      "Handle the numbers in front on their own, and raise them to any outside power too.",
      "Fractions with letters? Factor first. Cancel only what multiplies the whole top and the whole bottom, and add tops only over the same bottom.",
      "Same base on both sides of an equation? Set the exponents equal.",
      "Write the result in the form the choices use.",
    ],
  },
  tries: [
    {
      text: "For $x \\ne 0$, simplify $\\frac{(3x^2)^3}{9x^4}$.",
      choices: ["$3x$", "$\\frac{x^2}{3}$", "$3x^{10}$", "$3x^2$"],
      right: 3,
      why: "The cube reaches both factors: $(3x^2)^3 = 27x^6$. Then $\\frac{27}{9} = 3$ and $x^{6 - 4} = x^2$, so the answer is $3x^2$. $\\frac{x^2}{3}$ cubes the $x^2$ but not the 3. An outside power reaches every factor inside.",
      twin: {
        text: "For $x \\ne 0$, simplify $\\frac{(2x^4)^3}{4x^7}$.",
        choices: ["$\\frac{x^5}{2}$", "$2x^5$", "$2$", "$2x^{19}$"],
        right: 1,
        why: "The cube reaches both factors: $(2x^4)^3 = 8x^{12}$. Then $\\frac{8}{4} = 2$ and $x^{12 - 7} = x^5$, so the answer is $2x^5$. $\\frac{x^5}{2}$ cubes the $x^4$ but not the 2. An outside power reaches every factor inside.",
      },
    },
    {
      text: "For $x > 3$, which expression is equivalent to $\\frac{5}{x - 3} - \\frac{2}{x + 3}$?",
      choices: [
        "$\\frac{3x + 9}{x^2 - 9}$",
        "$\\frac{3}{x^2 - 9}$",
        "$\\frac{3x + 21}{x^2 - 9}$",
        "$\\frac{7x + 9}{x^2 - 9}$",
      ],
      right: 2,
      why: "The common bottom is $(x - 3)(x + 3) = x^2 - 9$. The top is $5(x + 3) - 2(x - 3) = 5x + 15 - 2x + 6 = 3x + 21$. $\\frac{3x + 9}{x^2 - 9}$ subtracts the 6 instead of adding it: the minus must reach the $-3$ too. $\\frac{3}{x^2 - 9}$ subtracts the tops without matching the bottoms. $\\frac{7x + 9}{x^2 - 9}$ adds the two fractions.",
      twin: {
        text: "For $x > 1$, which expression is equivalent to $\\frac{6}{x - 1} - \\frac{4}{x + 1}$?",
        choices: [
          "$\\frac{2x + 10}{x^2 - 1}$",
          "$\\frac{2x + 2}{x^2 - 1}$",
          "$\\frac{2}{x^2 - 1}$",
          "$\\frac{10x + 2}{x^2 - 1}$",
        ],
        right: 0,
        why: "The common bottom is $(x - 1)(x + 1) = x^2 - 1$. The top is $6(x + 1) - 4(x - 1) = 6x + 6 - 4x + 4 = 2x + 10$. $\\frac{2x + 2}{x^2 - 1}$ subtracts the 4 instead of adding it: the minus must reach the $-1$ too. $\\frac{2}{x^2 - 1}$ subtracts the tops without matching the bottoms. $\\frac{10x + 2}{x^2 - 1}$ adds the two fractions.",
      },
    },
    {
      text: "For $x > 1$, $\\sqrt[4]{x^m}$ is equivalent to $\\sqrt[3]{x^2}$, where $m$ is a constant. What is the value of $m$?",
      choices: ["$\\frac{3}{8}$", "$\\frac{8}{3}$", "$\\frac{1}{6}$", "$6$"],
      right: 1,
      why: "As powers, the roots are $x^{\\frac{m}{4}}$ and $x^{\\frac{2}{3}}$. The base is the same, so $\\frac{m}{4} = \\frac{2}{3}$ and $m = \\frac{8}{3}$. $\\frac{1}{6}$ divides by 4 instead of multiplying. $6$ writes $\\sqrt[3]{x^2}$ upside down, as $x^{\\frac{3}{2}}$.",
      twin: {
        text: "For $x > 1$, $\\sqrt[5]{x^m}$ is equivalent to $\\sqrt[4]{x^3}$, where $m$ is a constant. What is the value of $m$?",
        choices: ["$\\frac{15}{4}$", "$\\frac{4}{15}$", "$\\frac{3}{20}$", "$\\frac{20}{3}$"],
        right: 0,
        why: "As powers, the roots are $x^{\\frac{m}{5}}$ and $x^{\\frac{3}{4}}$. The base is the same, so $\\frac{m}{5} = \\frac{3}{4}$ and $m = \\frac{15}{4}$. $\\frac{3}{20}$ divides by 5 instead of multiplying. $\\frac{20}{3}$ writes $\\sqrt[4]{x^3}$ upside down, as $x^{\\frac{4}{3}}$.",
      },
    },
  ],
  traps: [
    {
      name: "Multiplying instead of adding",
      text: "$x^2 \\cdot x^3$ is $x^5$, not $x^6$. Multiply exponents only for a power of a power, like $(x^2)^3$.",
    },
    {
      name: "Flipped fraction exponent",
      text: "In $x^{\\frac{m}{n}}$, the bottom $n$ is the root. $x^{\\frac{2}{3}}$ is $\\sqrt[3]{x^2}$, not $\\sqrt{x^3}$.",
    },
    {
      name: "Canceling terms",
      text: "Only factors cancel. In $\\frac{x + 6}{6}$, the 6 is added, not multiplied, so the 6 does not cancel, and the answer is not $x$. Factor first, then cancel.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Overlap the graphs",
    steps: [
      "Type the original after $y =$, with every exponent in parentheses.",
      "Type each choice on its own line.",
      "Keep the choice that sits exactly on top of the original where $x > 0$.",
    ],
    type: ["y=sqrt(x)*cbrt(x^2)", "y=x^(7/6)"],
    note: "Once the exponent rules are known, working by hand is faster. Use the graph only as a backup check.",
  },
  quiz: [
    {
      text: "Priya simplifies $\\frac{2x + 8}{2}$ and gets $x + 8$. What went wrong?",
      choices: [
        "She should cancel the 8 with the 2 instead, to get $2x + 4$.",
        "She canceled a term, not a factor. Factoring first gives $\\frac{2(x + 4)}{2} = x + 4$.",
        "The bottom 2 cannot cancel at all, so nothing simplifies.",
        "She should multiply by the flip of 2 to get $4x + 16$.",
      ],
      right: 1,
      why: "Factor the top before canceling. $2x + 8 = 2(x + 4)$, so the 2 cancels with the whole top: $x + 4$. Priya divided only the $2x$ by 2, the **Canceling terms** trap, and left the 8 untouched. Dividing only the 8 makes the same mistake with the other term. The 2 can cancel once it is a factor of the whole top. Multiplying by 2 doubles the expression instead of dividing it.",
      subject: "math",
    },
    {
      text: "What is the best first step to simplify $\\frac{\\sqrt{x} \\cdot x^2}{x^{\\frac{1}{3}}}$ for $x > 0$?",
      choices: [
        "Multiply the exponents 2 and $\\frac{1}{3}$.",
        "Rewrite $\\sqrt{x}$ as $x^{\\frac{1}{2}}$, so every factor is a power of $x$.",
        "Square the whole expression to remove the root.",
        "Cancel the $x$ under the root with the $x$ on the bottom.",
      ],
      right: 1,
      why: "Put everything in one base first. With $\\sqrt{x} = x^{\\frac{1}{2}}$, the rules apply: $\\frac{1}{2} + 2 - \\frac{1}{3} = \\frac{13}{6}$, so the result is $x^{\\frac{13}{6}}$. Multiplying 2 by $\\frac{1}{3}$ is the multiplying instead of adding trap; the bottom power is divided, so its exponent is subtracted. Squaring changes the value. The two $x$ terms have different exponents, so they cannot simply cancel.",
      subject: "math",
    },
    {
      text: "Kai says that $x^{\\frac{2}{3}} \\cdot x^{\\frac{3}{4}} = x^{\\frac{1}{2}}$ for $x > 0$. What did he do wrong?",
      choices: [
        "He multiplied the exponents. Multiplying powers adds them, which gives $x^{\\frac{17}{12}}$.",
        "He should add the tops and the bottoms, which gives $x^{\\frac{5}{7}}$.",
        "He should subtract the exponents, which gives $x^{-\\frac{1}{12}}$.",
        "He should divide the exponents, which gives $x^{\\frac{8}{9}}$.",
      ],
      right: 0,
      why: "Same base, multiplying, so add the exponents: $\\frac{2}{3} + \\frac{3}{4} = \\frac{8}{12} + \\frac{9}{12} = \\frac{17}{12}$. Kai found $\\frac{2}{3} \\cdot \\frac{3}{4} = \\frac{1}{2}$, the multiplying instead of adding trap. Adding tops and bottoms is not how fractions add. Subtracting is the rule for dividing powers, not multiplying them. Dividing the exponents follows no rule.",
      subject: "math",
    },
    {
      text: "Which expression is equivalent to $x^6$?",
      choices: ["$x^2 \\cdot x^3$", "$(x^3)^3$", "$(x^2)^3$", "$\\frac{x^{12}}{x^2}$"],
      right: 2,
      why: "Pick the rule that fits each form. A power of a power multiplies: $(x^2)^3 = x^{2 \\cdot 3} = x^6$. The tempting $x^2 \\cdot x^3$ is a product, so its exponents add to 5, not 6: the multiplying instead of adding trap. $(x^3)^3$ is $x^9$. $\\frac{x^{12}}{x^2}$ subtracts to $x^{10}$; dividing 12 by 2 to get 6 uses the wrong rule.",
      subject: "math",
    },
    {
      text: "For $x > 0$, which expression is equivalent to $\\frac{\\sqrt[3]{x^5}}{x^{-\\frac{1}{3}}}$?",
      choices: ["$x^{-\\frac{5}{9}}$", "$x^{\\frac{14}{15}}$", "$x^{\\frac{4}{3}}$", "$x^2$"],
      right: 3,
      why: "Rewrite the root first: $\\sqrt[3]{x^5} = x^{\\frac{5}{3}}$. Dividing subtracts the exponents: $\\frac{5}{3} - (-\\frac{1}{3}) = \\frac{6}{3} = 2$, so the result is $x^2$. The tempting $x^{\\frac{4}{3}}$ subtracts $\\frac{1}{3}$ and loses the negative sign. $x^{\\frac{14}{15}}$ reads the root as $x^{\\frac{3}{5}}$, the flipped fraction exponent trap. $x^{-\\frac{5}{9}}$ multiplies the exponents.",
      subject: "math",
    },
  ],
};

export default lesson;
