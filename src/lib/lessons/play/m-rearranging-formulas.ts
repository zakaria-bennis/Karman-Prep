import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-rearranging-formulas-letters",
    title: "Treat the other letters like numbers",
    steps: [
      {
        do: "work",
        say: "Get $x$ alone. The moves are the same as with numbers.",
        text: "$y = mx + b$",
        at: { y: 11, m: 2, x: 4, b: 3 },
        lines: [
          {
            say: "$b$ is added, so subtract $b$",
            show: "$y - b = mx$",
            wrong: ["$y + b = mx$"],
            no: ["$b$ is added on the right. Subtract $b$ from both sides."],
          },
          {
            say: "$m$ multiplies $x$, so divide by $m$",
            show: "$\\frac{y - b}{m} = x$",
            wrong: ["$\\frac{y}{m} - b = x$", "$y - b - m = x$"],
            no: [
              "The whole left side is divided by $m$, not only $y$.",
              "$m$ multiplies $x$. Undo that by dividing.",
            ],
          },
        ],
        why: "The same two moves solve $11 = 2x + 3$. Letters only look harder.",
      },
      {
        do: "fill",
        say: "Dividing a side divides **all** of the side.",
        text: "From $2w = P - 2h$ comes $w =$ []",
        at: { P: 22, h: 7, w: 4 },
        tiles: ["$P - h$", "$\\frac{P}{2} - 2h$", "$\\frac{P - 2h}{2}$"],
        right: 2,
        no: [
          "The $P$ has to be divided by 2 as well.",
          "The $2h$ has to be divided by 2 as well.",
          null,
        ],
        why: "One long fraction bar divides everything above the bar.",
      },
      {
        do: "work",
        say: "The letter shows up **twice**? Factor the letter out.",
        text: "$T = c + cr$",
        at: { T: 50, c: 40, r: 0.25 },
        lines: [
          {
            say: "Take $c$ out of both terms",
            show: "$T = c(1 + r)$",
            wrong: ["$T = 2c + r$", "$T = c(c + r)$"],
            no: ["$cr$ is $c$ times $r$. It is not $c$ plus $r$.", "$c$ divided by $c$ is 1."],
          },
          {
            say: "Divide by what multiplies $c$",
            show: "$\\frac{T}{1 + r} = c$",
            wrong: ["$T - 1 - r = c$"],
            no: ["$1 + r$ multiplies $c$. Undo that by dividing."],
          },
        ],
        why: "Now $c$ is there only once, and $c$ is alone.",
      },
    ],
  },
  {
    id: "m-rearranging-formulas-under",
    title: "The letter is under a fraction bar",
    steps: [
      {
        do: "work",
        say: "Multiply first, so that $V$ comes out from under the bar.",
        text: "$d = \\frac{m}{V}$",
        at: { d: 5, m: 60, V: 12 },
        lines: [
          {
            say: "Multiply both sides by $V$",
            show: "$dV = m$",
            wrong: ["$d = mV$"],
            no: ["The left side has to be multiplied by $V$ too."],
          },
          {
            say: "Divide both sides by $d$",
            show: "$V = \\frac{m}{d}$",
            wrong: ["$V = \\frac{d}{m}$", "$V = m - d$"],
            no: [
              "Divide $m$ by $d$. Here the fraction is upside down.",
              "$d$ multiplies $V$, so divide by $d$. Do not subtract.",
            ],
          },
        ],
        why: "Out from under the bar, then alone.",
      },
      {
        do: "work",
        say: "The whole bottom moves together. Keep $b + c$ in parentheses.",
        text: "$d = \\frac{a}{b + c}$. Solve for $c$.",
        lines: [
          {
            say: "Multiply by the whole bottom",
            show: "$d(b + c) = a$",
            wrong: ["$db + c = a$"],
            no: ["$d$ multiplies all of $b + c$, so $c$ needs $d$ too."],
          },
          {
            say: "Divide by $d$",
            show: "$b + c = \\frac{a}{d}$",
            wrong: ["$b + c = a - d$"],
            no: ["$d$ multiplies the parentheses, so divide by $d$."],
          },
          {
            say: "Subtract $b$",
            show: "$c = \\frac{a}{d} - b$",
            wrong: ["$c = \\frac{a - b}{d}$"],
            no: ["$b$ is subtracted from the whole fraction, not from $a$ alone."],
          },
        ],
        why: "With $a = 24$, $b = 2$ and $d = 4$: $c = 6 - 2 = 4$, and $\\frac{24}{2 + 4}$ is 4 again.",
      },
    ],
  },
  {
    id: "m-rearranging-formulas-powers",
    title: "Undo squares and square roots",
    steps: [
      {
        do: "sort",
        say: "A square and a square root undo each other.",
        ask: "Which move frees the letter?",
        bins: ["Square both sides", "Take the square root"],
        cards: [
          {
            text: "$c = \\sqrt{n}$, for $n$",
            bin: 0,
            no: "$n$ is inside a root. Squaring undoes a root.",
          },
          { text: "$A = s^2$, for $s$", bin: 1, no: "$s$ is squared. A root undoes a square." },
          {
            text: "$t = \\sqrt{\\frac{h}{5}}$, for $h$",
            bin: 0,
            no: "$h$ is inside a root. Squaring undoes a root.",
          },
          {
            text: "$\\frac{F}{k} = v^2$, for $v$",
            bin: 1,
            no: "$v$ is squared. A root undoes a square.",
          },
        ],
        why: "Inside a root: square. Squared: take the root.",
      },
      {
        do: "work",
        say: "$h$ is inside the root, so the root goes first.",
        text: "$t = \\sqrt{\\frac{h}{5}}$",
        at: { t: 3, h: 45 },
        lines: [
          {
            say: "Square both sides",
            show: "$t^2 = \\frac{h}{5}$",
            wrong: ["$t^2 = \\frac{h^2}{25}$"],
            no: ["Squaring removes the root. What was inside stays as it was."],
          },
          {
            say: "Multiply by 5",
            show: "$5t^2 = h$",
            wrong: ["$(5t)^2 = h$", "$5t = h$"],
            no: ["Only $t$ is squared. The 5 comes later.", "The left side is $t^2$, not $t$."],
          },
        ],
        why: "Check with $t = 3$: $h = 45$, and $\\sqrt{\\frac{45}{5}} = 3$.",
      },
      {
        do: "work",
        say: "Here only $v$ is squared. Clear the rest away, then take the root.",
        text: "$K = \\frac{1}{2}mv^2$",
        at: { K: 18, m: 4, v: 3 },
        lines: [
          {
            say: "Multiply by 2",
            show: "$2K = mv^2$",
            wrong: ["$\\frac{K}{2} = mv^2$"],
            no: ["Multiply by 2 to undo the half."],
          },
          {
            say: "Divide by $m$",
            show: "$\\frac{2K}{m} = v^2$",
            wrong: ["$2K - m = v^2$"],
            no: ["$m$ multiplies $v^2$, so divide by $m$."],
          },
          {
            say: "Take the square root",
            show: "$\\sqrt{\\frac{2K}{m}} = v$",
            wrong: ["$\\frac{\\sqrt{2K}}{m} = v$", "$\\frac{K}{m} = v$"],
            no: [
              "The root goes over the whole side, $m$ included.",
              "That is half of $v^2$. A square is undone by a root, not by dividing by 2.",
            ],
          },
        ],
        why: "The root comes last, over everything.",
      },
      {
        do: "choose",
        say: "Numbers can check a formula. Take a circle with $r = 3$, so $A = 9\\pi$.",
        ask: "Which choice gives back 3?",
        options: [
          "$r = \\frac{\\sqrt{A}}{\\pi}$",
          "$r = \\sqrt{\\frac{A}{\\pi}}$",
          "$r = \\frac{A}{2\\pi}$",
        ],
        right: 1,
        at: { r: 3, A: 28.274333882308138 },
        no: [
          "$\\sqrt{9\\pi}$ divided by $\\pi$ is about 1.7.",
          null,
          "$9\\pi$ divided by $2\\pi$ is 4.5.",
        ],
        why: "$\\frac{9\\pi}{\\pi}$ is 9, and the square root of 9 is 3.",
      },
    ],
  },
];

export default parts;
