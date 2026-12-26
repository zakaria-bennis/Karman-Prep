import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-polynomials-zeros",
    title: "Zero means factor",
    steps: [
      {
        do: "fill",
        say: "If the graph crosses at 3, then $(x - 3)$ is a **factor**.",
        ask: "This one crosses at $-2$. Which factor does it have?",
        text: "A zero at $-2$ gives the factor []",
        tiles: ["$(x - 2)$", "$(x + 2)$", "$(x)$"],
        right: 1,
        no: ["Put $-2$ in: $-2 - 2$ is $-4$, not 0.", null, "That is 0 when $x$ is 0, not $-2$."],
        why: "$x + 2$ is 0 exactly when $x$ is $-2$. The sign turns around.",
      },
      {
        do: "choose",
        say: "A **squared** factor touches the axis and turns back.",
        text: "$y = (x + 1)^2(x - 3)$",
        ask: "What does this graph do at $x = -1$ and $x = 3$?",
        options: [
          "Touches at $-1$, crosses at $3$",
          "Crosses at $-1$, touches at $3$",
          "Crosses at both",
        ],
        right: 0,
        no: [
          null,
          "The square is on $(x + 1)$, so the touch is at $-1$.",
          "$(x + 1)$ is squared, so there it touches and turns back.",
        ],
        why: "Squared: it touches. Alone: it goes straight through.",
      },
      {
        do: "sort",
        say: "$p(0)$ is not a zero. It is where the graph crosses the **$y$-axis**.",
        ask: "What does each one tell you?",
        bins: ["A zero", "The y-intercept"],
        cards: [
          { text: "$p(4) = 0$", bin: 0, no: "It comes out as 0, so 4 is a zero." },
          { text: "$p(0) = 4$", bin: 1, no: "At $x = 0$ it is 4 high. That is on the $y$-axis." },
          { text: "$p(0) = -6$", bin: 1, no: "At $x = 0$ it is at $-6$. That is on the $y$-axis." },
          { text: "$p(-6) = 0$", bin: 0, no: "It comes out as 0, so $-6$ is a zero." },
        ],
        why: "Out comes 0: a zero. In goes 0: the $y$-intercept.",
      },
    ],
  },
  {
    id: "m-polynomials-remainder",
    title: "The remainder is just p of a number",
    steps: [
      {
        do: "work",
        say: "Dividing by $x - 2$? The remainder is $p(2)$. **No long division.**",
        text: "$p(x) = 2x^3 - 5x^2 + x + 7$, divided by $x - 2$",
        lines: [
          {
            say: "Put in a number",
            show: "$p(2) = 2(8) - 5(4) + 2 + 7$",
            wrong: ["$p(-2) = 2(-8) - 5(4) - 2 + 7$"],
            no: ["$x - 2$ is 0 at $+2$, so use 2."],
          },
          {
            say: "Work it out",
            show: "$16 - 20 + 2 + 7 = 5$",
            wrong: ["$16 + 20 + 2 + 7 = 45$"],
            no: ["It is minus $5(4)$, so $-20$."],
          },
        ],
        why: "The remainder is 5. It is not 0, so $x - 2$ is not a factor.",
      },
      {
        do: "choose",
        say: "A remainder of **0** means it is a factor.",
        text: "$p(x) = x^3 - 7x - 6$",
        ask: "Which one is a factor?",
        options: ["$x - 1$", "$x + 1$", "$x - 2$"],
        right: 1,
        no: ["$p(1) = 1 - 7 - 6 = -12$, not 0.", null, "$p(2) = 8 - 14 - 6 = -12$, not 0."],
        why: "For $x + 1$, use $-1$: $-1 + 7 - 6 = 0$.",
      },
    ],
  },
];

export default parts;
