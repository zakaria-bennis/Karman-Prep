import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-exponents-and-radicals-rules",
    title: "Multiply: add. Divide: subtract. Power of a power: multiply",
    steps: [
      {
        do: "choose",
        say: "$x^2$ is two $x$'s multiplied. $x^3$ is three $x$'s multiplied.",
        ask: "So what is $x^2 \\cdot x^3$?",
        at: { x: 2 },
        options: ["$x^5$", "$x^6$", "$x^{23}$"],
        right: 0,
        no: [
          null,
          "Count them: $x \\cdot x$ times $x \\cdot x \\cdot x$.",
          "Count them: two, then three more.",
        ],
        why: "Two and three make five. When you multiply, **add** the exponents.",
      },
      {
        do: "sort",
        say: "What happens to the exponents?",
        bins: ["Add", "Multiply"],
        cards: [
          {
            text: "$x^4 \\cdot x^2$",
            bin: 0,
            no: "Two powers side by side: four and two more make six.",
          },
          { text: "$(x^4)^2$", bin: 1, no: "A power of a power: $x^4$ twice, which is eight." },
          { text: "$(y^3)^5$", bin: 1, no: "A power of a power: $y^3$ five times over." },
          { text: "$y^3 \\cdot y$", bin: 0, no: "Side by side: three and one more make four." },
        ],
        why: "Side by side, add. A power on top of a power, multiply.",
      },
      {
        do: "fill",
        say: "Dividing? The bottom **cancels** some of the top.",
        text: "$\\frac{x^7}{x^3} =$ []",
        at: { x: 2 },
        tiles: ["$x^{10}$", "$x^{4}$", "$x^{21}$"],
        right: 1,
        no: [
          "That adds, as if the powers were side by side.",
          null,
          "That multiplies, as if it were a power of a power.",
        ],
        why: "Three of the seven cancel, and four are left. When you divide, **subtract** the exponents.",
      },
      {
        do: "fill",
        say: "An outside power reaches **everything** inside, numbers too.",
        text: "$(2x^3)^4 =$ [] $x^{12}$",
        at: { x: 1 },
        tiles: ["$2$", "$8$", "$16$"],
        right: 2,
        no: [
          "The 2 is inside, so it is raised to the 4th power as well.",
          "$2^4$ means $2 \\cdot 2 \\cdot 2 \\cdot 2$, not $2 \\cdot 4$.",
          null,
        ],
        why: "$2^4 = 16$, and 3 times 4 is 12.",
      },
    ],
  },
  {
    id: "m-exponents-and-radicals-roots",
    title: "One base, then rules",
    steps: [
      {
        do: "fill",
        say: "A root is an exponent too. The **bottom** of the fraction is the root.",
        text: "$\\sqrt[3]{x^2} =$ []",
        at: { x: 8 },
        tiles: ["$x^{\\frac{3}{2}}$", "$x^{\\frac{2}{3}}$", "$x^{6}$"],
        right: 1,
        no: [
          "Upside down. It is a third root, so the 3 goes on the bottom.",
          null,
          "A root divides. It does not multiply.",
        ],
        why: "Power on top, root on the bottom: $\\frac{2}{3}$.",
      },
      {
        do: "work",
        say: "Turn the roots into powers. Then the rules do the rest.",
        text: "$\\sqrt{x} \\cdot \\sqrt[3]{x^2}$",
        at: { x: 64 },
        lines: [
          {
            say: "Write both as powers",
            show: "$x^{\\frac{1}{2}} \\cdot x^{\\frac{2}{3}}$",
            wrong: ["$x^{2} \\cdot x^{\\frac{3}{2}}$"],
            no: ["The root goes on the bottom: $\\frac{1}{2}$ and $\\frac{2}{3}$."],
          },
          {
            say: "Side by side, so add",
            show: "$x^{\\frac{7}{6}}$",
            wrong: ["$x^{\\frac{1}{3}}$", "$x^{\\frac{3}{5}}$"],
            no: [
              "That multiplies them. Side by side means add.",
              "Get the same bottom first: $\\frac{3}{6} + \\frac{4}{6}$.",
            ],
          },
        ],
        why: "$\\frac{1}{2} + \\frac{2}{3} = \\frac{7}{6}$.",
      },
    ],
  },
  {
    id: "m-exponents-and-radicals-fractions",
    title: "Fractions with letters: cancel factors, never terms",
    steps: [
      {
        do: "sort",
        say: "You can cancel what is **multiplied**. You cannot cancel what is added.",
        ask: "Does the 6 cancel?",
        bins: ["Cancels", "Does not"],
        cards: [
          { text: "$\\frac{6x}{6}$", bin: 0, no: "The 6 multiplies the whole top, so it cancels." },
          {
            text: "$\\frac{x + 6}{6}$",
            bin: 1,
            no: "The 6 is added. At $x = 6$ the fraction is 2, not 6.",
          },
          {
            text: "$\\frac{6(x + 1)}{6}$",
            bin: 0,
            no: "The 6 multiplies the whole top, so it cancels.",
          },
          { text: "$\\frac{6x + 1}{6}$", bin: 1, no: "The 6 multiplies only part of the top." },
        ],
        why: "A number cancels when it multiplies the whole top and the whole bottom.",
      },
      {
        do: "work",
        say: "To divide, **flip** the second fraction and multiply. Then factor.",
        text: "$\\frac{x^2 - 9}{2x} \\div \\frac{x + 3}{4x^2}$",
        at: { x: 5 },
        lines: [
          {
            say: "Flip and multiply",
            show: "$\\frac{x^2 - 9}{2x} \\cdot \\frac{4x^2}{x + 3}$",
            wrong: ["$\\frac{2x}{x^2 - 9} \\cdot \\frac{x + 3}{4x^2}$"],
            no: ["Flip the second fraction, not the first."],
          },
          {
            say: "Factor the top",
            show: "$\\frac{(x - 3)(x + 3)}{2x} \\cdot \\frac{4x^2}{x + 3}$",
            wrong: ["$\\frac{(x - 3)(x - 3)}{2x} \\cdot \\frac{4x^2}{x + 3}$"],
            no: ["$x^2 - 9$ is $(x - 3)(x + 3)$, one of each sign."],
          },
          {
            say: "Cancel $x + 3$ and $2x$",
            show: "$2x(x - 3)$",
            wrong: ["$2(x - 3)$"],
            no: ["$4x^2$ over $2x$ is $2x$. One $x$ stays."],
          },
        ],
        why: "Factor first. Then you can see which factors cancel.",
      },
      {
        do: "choose",
        say: "Add the tops only when the bottoms **match**.",
        ask: "What is $\\frac{1}{x} + \\frac{1}{2}$?",
        at: { x: 4 },
        options: ["$\\frac{2}{x + 2}$", "$\\frac{2 + x}{2x}$", "$\\frac{1}{2x}$"],
        right: 1,
        no: [
          "Try $x = 2$: a half and a half make 1, but this fraction is a half.",
          null,
          "Try $x = 2$: a half and a half make 1, but this fraction is a quarter.",
        ],
        why: "The first bottom needs a 2, the second an $x$: $\\frac{2}{2x} + \\frac{x}{2x}$.",
      },
    ],
  },
  {
    id: "m-exponents-and-radicals-equal",
    title: "Same base: set the exponents equal",
    steps: [
      {
        do: "work",
        say: "The same base on both sides? Then the **exponents are equal**.",
        text: "For $x > 1$, $\\sqrt[5]{x^m} = \\sqrt[3]{x}$. What is $m$?",
        lines: [
          {
            say: "Write both as powers",
            show: "$x^{\\frac{m}{5}} = x^{\\frac{1}{3}}$",
            wrong: ["$x^{\\frac{5}{m}} = x^3$"],
            no: ["The root goes on the bottom: $\\frac{m}{5}$ and $\\frac{1}{3}$."],
          },
          { say: "Set the exponents equal", show: "$\\frac{m}{5} = \\frac{1}{3}$" },
          {
            say: "Multiply both sides by 5",
            show: "$m = \\frac{5}{3}$",
            wrong: ["$m = \\frac{1}{15}$"],
            no: ["That divides by 5. Multiply both sides by 5."],
          },
        ],
        why: "$x$ is the base on both sides, so $\\frac{m}{5}$ and $\\frac{1}{3}$ have to match.",
      },
      {
        do: "fill",
        say: "Two different numbers as bases? Write both with **one base** first.",
        text: "$4^n = 2^{10}$, so $n =$ []",
        tiles: ["$5$", "$10$", "$20$"],
        right: 0,
        no: [
          null,
          "$4^{10}$ is $2^{20}$. Write 4 as $2^2$ first.",
          "$4^{20}$ is $2^{40}$. Write 4 as $2^2$ first.",
        ],
        why: "$4^n = (2^2)^n = 2^{2n}$, so $2n = 10$.",
      },
    ],
  },
];

export default parts;
