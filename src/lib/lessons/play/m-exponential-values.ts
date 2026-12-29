import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-exponential-values-output",
    title: "Put a number in",
    steps: [
      {
        do: "work",
        say: "The power comes **first**. Multiply after that, and add last.",
        text: "$f(x) = 3(2)^x + 4$. What is $f(5)$?",
        lines: [
          {
            say: "The power",
            show: "$2^5 = 32$",
            wrong: ["$2^5 = 10$"],
            no: ["$2^5$ is five 2s multiplied, not 2 times 5."],
          },
          {
            say: "Multiply by 3, then add 4",
            show: "$3 \\cdot 32 + 4 = 100$",
            wrong: ["$3 \\cdot 36 = 108$", "$6^5 + 4 = 7{,}780$"],
            no: [
              "Multiply before you add the 4.",
              "The exponent belongs to the 2 only, not to the 3.",
            ],
          },
        ],
        why: "The point $(5, 100)$ is on the graph.",
      },
      {
        do: "sort",
        say: "Any positive number to the power **0** is 1. A **negative** power divides.",
        ask: "Is the value 1, or less than 1?",
        bins: ["Equal to 1", "Less than 1"],
        cards: [
          { text: "$5^0$", bin: 0, no: "The power 0 gives 1, not 0 and not 5." },
          {
            text: "$2^{-3}$",
            bin: 1,
            no: "$2^{-3}$ is 1 divided by $2^3$, which is $\\frac{1}{8}$.",
          },
          { text: "$(0.6)^0$", bin: 0, no: "The power 0 gives 1 for 0.6 too." },
          { text: "$4^{-1}$", bin: 1, no: "$4^{-1}$ is 1 divided by 4." },
        ],
        why: "A negative power does not make the value negative. It makes a fraction.",
      },
    ],
  },
  {
    id: "m-exponential-values-input",
    title: "Find the input",
    steps: [
      {
        do: "work",
        say: "Get the power **alone**. Then ask which exponent gives that number.",
        text: "$f(x) = 2(3)^x + 1$. For which $x$ is $f(x) = 163$?",
        at: { x: 4 },
        lines: [
          { say: "Set the rule equal to 163", show: "$2(3)^x + 1 = 163$" },
          {
            say: "Subtract 1, then divide by 2",
            show: "$3^x = 81$",
            wrong: ["$6^x = 162$", "$3^x = 162$"],
            no: ["2 times $3^x$ is not $6^x$. Divide by 2.", "Divide 162 by 2 as well."],
          },
          {
            say: "Which power of 3 is 81?",
            show: "$x = 4$",
            wrong: ["$x = 27$"],
            no: ["27 is 81 divided by 3. Count how many 3s multiply to 81."],
          },
        ],
        why: "$3 \\cdot 3 \\cdot 3 \\cdot 3 = 81$, and $2 \\cdot 81 + 1 = 163$.",
      },
      {
        do: "choose",
        say: "One step to the right multiplies the output by the **base**.",
        text: "$g(x) = a(3)^x$, where $a$ is a constant, and $g(2) = 45$.",
        ask: "What is $g(3)$?",
        options: ["$48$", "$90$", "$135$"],
        right: 2,
        no: [
          "That adds 3. Each step multiplies by 3.",
          "The base is 3, so multiply by 3, not 2.",
          null,
        ],
        why: "$45 \\cdot 3 = 135$. You did not need $a$.",
      },
    ],
  },
  {
    id: "m-exponential-values-intercept",
    title: "The y-intercept, and the number in front",
    steps: [
      {
        do: "choose",
        say: "The $y$-intercept is the output at $x = 0$. Put 0 in.",
        ask: "Where does $y = 6(2)^x + 5$ cross the $y$-axis?",
        options: ["$(0, 5)$", "$(0, 6)$", "$(0, 11)$"],
        right: 2,
        no: [
          "$2^0$ is 1, not 0, so the 6 stays.",
          "6 is the number in front. The 5 is added to it.",
          null,
        ],
        why: "$6 \\cdot 1 + 5 = 11$.",
      },
      {
        do: "fill",
        say: "With $x + 2$ in the exponent, the exponent at $x = 0$ is **2**, not 0.",
        text: "The graph of $y = 3(2)^{x + 2}$ crosses the $y$-axis at $y =$ []",
        tiles: ["$3$", "$12$", "$36$"],
        right: 1,
        no: [
          "3 would be right if the exponent were 0. At $x = 0$ the exponent is 2.",
          null,
          "The exponent belongs to the 2 only: $3 \\cdot 2^2$, not $(3 \\cdot 2)^2$.",
        ],
        why: "$3 \\cdot 2^2 = 12$.",
      },
      {
        do: "choose",
        say: "The number in front is the output where the **exponent is 0**.",
        text: "These three forms define the same function $f$.",
        ask: "Which form shows the value of $f(2)$ as the number in front?",
        options: ["$40(1.5)^x$", "$60(1.5)^{x - 1}$", "$90(1.5)^{x - 2}$"],
        right: 2,
        no: [
          "Here the exponent is 0 at $x = 0$, so 40 is $f(0)$.",
          "Here the exponent is 0 at $x = 1$, so 60 is $f(1)$.",
          null,
        ],
        why: "At $x = 2$ the exponent $x - 2$ is 0, so $f(2) = 90$.",
      },
    ],
  },
  {
    id: "m-exponential-values-limit",
    title: "The value the curve never reaches",
    steps: [
      {
        do: "move",
        say: "The curve $y = 6(0.5)^x$ keeps falling, but some height is never reached.",
        ask: "Slide the line to the height the curve gets closer and closer to.",
        scene: {
          kind: "line",
          x: [-1, 9],
          y: [-2, 8],
          from: [0, 4],
          to: [0, 0],
          only: "b",
          draw: [{ exp: [6, 0.5], tone: "blue" }],
        },
        no: "Follow the curve to the right. Which height does the curve come closer to?",
        why: "Half of a positive number is still positive, so the curve stays above 0.",
      },
      {
        do: "choose",
        say: "Adding 3 lifts the whole curve by 3, and that height with it.",
        text: "$g(x) = 6(0.5)^x + 3$ is greater than $k$ for every $x$.",
        ask: "What is the greatest possible value of $k$?",
        options: ["$0$", "$3$", "$9$"],
        right: 1,
        no: [
          "0 works for $6(0.5)^x$ alone. Here 3 is added to every output.",
          null,
          "9 is $g(0)$. Farther right, the outputs are less than 9.",
        ],
        why: "The outputs get as close to 3 as you like, but never reach 3.",
      },
    ],
  },
];

export default parts;
