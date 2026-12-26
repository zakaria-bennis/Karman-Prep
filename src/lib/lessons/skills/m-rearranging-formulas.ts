import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-rearranging-formulas",
  spot: "A formula with several letters, and the words which equation gives one letter in terms of the others.",
  rules: [
    "Other letters act like numbers",
    "Under a fraction bar: multiply both sides",
    "Undo a square with $\\sqrt{\\;\\;}$",
    "Undo $\\sqrt{\\;\\;}$ with a square",
  ],
  figure: {
    kind: "balance",
    left: "$K$",
    right: "$\\frac{1}{2}mv^2$",
    steps: [
      { move: "Multiply by 2", left: "$2K$", right: "$mv^2$" },
      { move: "Divide by $m$", left: "$\\frac{2K}{m}$", right: "$v^2$" },
      { move: "Take the square root", left: "$\\sqrt{\\frac{2K}{m}}$", right: "$v$" },
    ],
  },
  strategy: {
    name: "Peel to the letter",
    steps: [
      "Find the letter the question asks for. Treat every other letter like a number.",
      "If the letter is under a fraction bar or a square root, first multiply or square both sides.",
      "Undo what is around the letter, from the outside in, with the same move on both whole sides.",
      "If the letter shows up twice, collect both on one side and factor the letter out.",
    ],
  },
  tries: [
    {
      text: "The equation $4a - 3b = 24$ relates the variables $a$ and $b$. Which equation correctly expresses $b$ in terms of $a$?",
      choices: [
        "$b = \\frac{24 - 4a}{3}$",
        "$b = \\frac{4a + 24}{3}$",
        "$b = \\frac{4a - 24}{3}$",
        "$b = 4a - 8$",
      ],
      right: 2,
      why: "Subtract $4a$: $-3b = 24 - 4a$. Divide every term by $-3$: $b = \\frac{4a - 24}{3}$. The choice with $24 - 4a$ on top divides by 3 and forgets the minus. $4a - 8$ is the **Divided one part** trap: only the 24 was divided by 3.",
      twin: {
        text: "The equation $5p + 2q = 30$ relates the variables $p$ and $q$. Which equation correctly expresses $q$ in terms of $p$?",
        choices: [
          "$q = \\frac{30 - 5p}{2}$",
          "$q = 15 - 5p$",
          "$q = \\frac{5p - 30}{2}$",
          "$q = \\frac{30 + 5p}{2}$",
        ],
        right: 0,
        why: "Subtract $5p$: $2q = 30 - 5p$. Divide the whole right side by 2: $q = \\frac{30 - 5p}{2}$. $15 - 5p$ is the **Divided one part** trap: only the 30 was divided by 2. The choice with $5p - 30$ on top turns both signs around, and the choice with $30 + 5p$ adds $5p$ instead of subtracting.",
      },
    },
    {
      text: "The formula $A = 6s^2$ gives the surface area $A$ of a cube with side length $s$. Which equation correctly gives $s$ in terms of $A$?",
      choices: [
        "$s = \\frac{A}{12}$",
        "$s = \\sqrt{\\frac{A}{6}}$",
        "$s = \\frac{\\sqrt{A}}{6}$",
        "$s = \\frac{A^2}{36}$",
      ],
      right: 1,
      why: "Only $s$ is squared, so divide by 6 first: $\\frac{A}{6} = s^2$. Then take the square root of the whole side: $s = \\sqrt{\\frac{A}{6}}$. $\\frac{\\sqrt{A}}{6}$ is the **Root on one part** trap. $\\frac{A}{12}$ treats the square as times 2. $\\frac{A^2}{36}$ squares again instead of taking a root.",
      twin: {
        text: "The formula $S = 4\\pi r^2$ gives the surface area $S$ of a sphere with radius $r$. Which equation correctly gives $r$ in terms of $S$?",
        choices: [
          "$r = \\frac{\\sqrt{S}}{4\\pi}$",
          "$r = \\frac{S}{8\\pi}$",
          "$r = \\frac{S^2}{16\\pi^2}$",
          "$r = \\sqrt{\\frac{S}{4\\pi}}$",
        ],
        right: 3,
        why: "Only $r$ is squared, so divide by $4\\pi$ first: $\\frac{S}{4\\pi} = r^2$. Then take the square root of the whole side: $r = \\sqrt{\\frac{S}{4\\pi}}$. $\\frac{\\sqrt{S}}{4\\pi}$ is the **Root on one part** trap. $\\frac{S}{8\\pi}$ treats the square as times 2.",
      },
    },
    {
      text: "In the formula $I = \\frac{V}{R + r}$, all variables are positive. Which equation correctly expresses $R$ in terms of $I$, $V$ and $r$?",
      choices: [
        "$R = \\frac{V}{I} - r$",
        "$R = \\frac{V - r}{I}$",
        "$R = VI - r$",
        "$R = \\frac{I}{V} - r$",
      ],
      right: 0,
      why: "$R$ is under the fraction bar, so multiply both sides by $R + r$: $I(R + r) = V$. Divide by $I$: $R + r = \\frac{V}{I}$. Subtract $r$: $R = \\frac{V}{I} - r$. In $\\frac{V - r}{I}$, the $r$ is subtracted too early. $VI - r$ multiplies by $I$ instead of dividing. $\\frac{I}{V} - r$ has the fraction upside down.",
      twin: {
        text: "In the formula $n = \\frac{a}{b - c}$, all variables are positive and $b > c$. Which equation correctly expresses $b$ in terms of $n$, $a$ and $c$?",
        choices: [
          "$b = \\frac{a + c}{n}$",
          "$b = \\frac{a}{n} - c$",
          "$b = \\frac{a}{n} + c$",
          "$b = an + c$",
        ],
        right: 2,
        why: "$b$ is under the fraction bar, so multiply both sides by $b - c$: $n(b - c) = a$. Divide by $n$: $b - c = \\frac{a}{n}$. Add $c$: $b = \\frac{a}{n} + c$. In $\\frac{a + c}{n}$, the $c$ is added too early. $\\frac{a}{n} - c$ keeps the minus. $an + c$ multiplies by $n$ instead of dividing.",
      },
    },
  ],
  traps: [
    {
      name: "Divided one part",
      text: "Dividing a side means dividing all of the side. From $2w = P - 2h$ comes $w = \\frac{P - 2h}{2}$, not $P - h$.",
    },
    {
      name: "Root on one part",
      text: "Get the square alone before you take the root. From $A = 6s^2$ comes $s = \\sqrt{\\frac{A}{6}}$, not $\\frac{\\sqrt{A}}{6}$.",
    },
    {
      name: "Letter on both sides",
      text: "$p = S - pt$ does not give $p$, because $p$ is still on the right. Factor first: $S = p(1 + t)$, so $p = \\frac{S}{1 + t}$.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Test it with numbers",
    steps: [
      "Pick a simple number for every letter except the one alone in the formula. Different numbers, not 0 or 1.",
      "Type the formula with those numbers to get the last letter.",
      "Type each choice with the same numbers. The right one gives back the number you picked.",
    ],
    type: ["1/2*4*3^2", "sqrt(2*18/4)", "2*18/4"],
    note: "With $m = 4$ and $v = 3$, $K = 18$. The choice $\\sqrt{\\frac{2K}{m}}$ gives back 3. The choice $\\frac{2K}{m}$ gives 9. For a two-step formula, rearranging by hand is faster.",
  },
  quiz: [
    {
      text: "The total cost $T$, in dollars, of renting a kayak for $h$ hours is $T = 15h + 40$. Which equation correctly expresses $h$ in terms of $T$?",
      choices: [
        "$h = \\frac{T}{15} - 40$",
        "$h = \\frac{T - 40}{15}$",
        "$h = \\frac{T + 40}{15}$",
        "$h = 15(T - 40)$",
      ],
      right: 1,
      why: "Subtract 40 first: $T - 40 = 15h$. Then divide the whole side by 15. $\\frac{T}{15} - 40$ is the **Divided one part** trap: the 40 was not divided. $\\frac{T + 40}{15}$ adds the 40 instead of subtracting. $15(T - 40)$ multiplies by 15 instead of dividing. Test: 2 hours cost 70 dollars, and $\\frac{70 - 40}{15} = 2$.",
      subject: "math",
    },
    {
      text: "In $c = \\sqrt{\\frac{5w}{h}}$, all variables are positive. You want $w$ in terms of $c$ and $h$. What should you do first?",
      choices: [
        "Multiply both sides by $h$.",
        "Divide both sides by 5.",
        "Square both sides.",
        "Take the square root of both sides.",
      ],
      right: 2,
      why: "The square root covers everything else on the right, so undo the root first: $c^2 = \\frac{5w}{h}$. Then $w = \\frac{c^2 h}{5}$. The $h$ and the 5 are inside the root, so multiplying by $h$ or dividing by 5 does not remove them yet. A second square root goes further from $w$.",
      subject: "math",
    },
    {
      text: "The formula $S = p + pt$ gives the total price $S$ of an item with price $p$ and tax rate $t$. Which equation correctly expresses $p$ in terms of $S$ and $t$?",
      choices: [
        "$p = \\frac{S}{1 + t}$",
        "$p = S - pt$",
        "$p = \\frac{S - t}{2}$",
        "$p = \\frac{S}{t}$",
      ],
      right: 0,
      why: "$p$ shows up twice, so factor it out: $S = p(1 + t)$. Divide by $1 + t$. $p = S - pt$ is the **Letter on both sides** trap: $p$ is still on the right. $\\frac{S - t}{2}$ reads $p + pt$ as $2p + t$. $\\frac{S}{t}$ drops the first $p$. Test: $p = 50$ and $t = 0.1$ give $S = 55$, and $\\frac{55}{1.1} = 50$.",
      subject: "math",
    },
    {
      text: "The formula $V = \\frac{1}{3}\\pi r^2 h$ gives the volume $V$ of a cone with radius $r$ and height $h$. Which equation correctly gives $r$ in terms of $V$ and $h$?",
      choices: [
        "$r = \\frac{3V}{\\pi h}$",
        "$r = \\frac{\\sqrt{3V}}{\\pi h}$",
        "$r = \\sqrt{\\frac{V}{3\\pi h}}$",
        "$r = \\sqrt{\\frac{3V}{\\pi h}}$",
      ],
      right: 3,
      why: "Multiply by 3: $3V = \\pi r^2 h$. Divide by $\\pi h$: $\\frac{3V}{\\pi h} = r^2$. Take the square root of the whole side. $\\frac{3V}{\\pi h}$ stops at $r^2$. $\\frac{\\sqrt{3V}}{\\pi h}$ is the **Root on one part** trap. $\\sqrt{\\frac{V}{3\\pi h}}$ divides by 3 instead of multiplying.",
      subject: "math",
    },
    {
      text: "In the equation $\\frac{1}{f} = \\frac{1}{a} + \\frac{1}{b}$, all variables are positive. Which equation correctly expresses $f$ in terms of $a$ and $b$?",
      choices: [
        "$f = a + b$",
        "$f = \\frac{ab}{a + b}$",
        "$f = \\frac{a + b}{ab}$",
        "$f = \\frac{1}{a + b}$",
      ],
      right: 1,
      why: "Write the right side as one fraction: $\\frac{1}{f} = \\frac{b + a}{ab}$. Now turn both sides upside down: $f = \\frac{ab}{a + b}$. $a + b$ turns each fraction upside down on its own, before they are added. $\\frac{a + b}{ab}$ is still $\\frac{1}{f}$. Test: $a = 3$ and $b = 6$ give $\\frac{1}{f} = \\frac{1}{2}$, and $\\frac{18}{9} = 2$.",
      subject: "math",
    },
  ],
};

export default lesson;
