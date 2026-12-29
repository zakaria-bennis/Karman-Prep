import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-exponential-functions-factor",
    title: "A percent change is one multiplication",
    steps: [
      {
        do: "fill",
        say: "Growing by 5% means **keeping all of it** and adding 5%.",
        ask: "What do you multiply by?",
        text: "600 deer, one year later: $600$ times []",
        tiles: ["$0.05$", "$1.05$", "$1.5$"],
        right: 1,
        no: ["That leaves only 5% of the herd. 30 deer!", null, "1.5 is growing by 50%."],
        why: "$1 + 0.05$. The 1 keeps the herd, and the 0.05 is the growth.",
      },
      {
        do: "sort",
        say: "A factor under 1 makes the amount shrink. A factor over 1 makes the amount grow.",
        ask: "What happens each year?",
        bins: ["Grows", "Shrinks"],
        cards: [
          { text: "$200(1.3)^t$", bin: 0, no: "1.3 is more than 1, so it grows by 30%." },
          { text: "$900(0.85)^t$", bin: 1, no: "0.85 is less than 1, so some is lost each year." },
          { text: "$50(1.02)^t$", bin: 0, no: "1.02 is a little more than 1, so it grows by 2%." },
          { text: "$80(0.5)^t$", bin: 1, no: "0.5 keeps half, so it shrinks." },
        ],
        why: "Only the number under the $t$ decides. The one in front is the start.",
      },
      {
        do: "choose",
        say: "To shrink, multiply by the part that is **kept**.",
        text: "A car loses 15% of its value each year.",
        ask: "What do you multiply by each year?",
        options: ["$0.15$", "$0.85$", "$1.15$"],
        right: 1,
        no: [
          "0.15 is the part that is lost. The car would be worth almost nothing.",
          null,
          "1.15 adds 15%. The car loses value.",
        ],
        why: "$1 - 0.15 = 0.85$. The car keeps 85% of its value.",
      },
    ],
  },
  {
    id: "m-exponential-functions-model",
    title: "Start times factor",
    steps: [
      {
        do: "build",
        say: "Start, times the factor, to the number of steps.",
        text: "600 deer now, growing 5% each year. How many after $t$ years?",
        tiles: ["$600$", "$(1.05)$", "$^{t}$", "$(0.05)$", "$^{5}$"],
        use: 3,
        no: "Start with the herd now. Then the factor for one year, raised to the years.",
        why: "Each year multiplies by 1.05 again, so the years go up in the exponent.",
      },
      {
        do: "choose",
        say: "A herd grows by 5% each year. After the first year, that is 5% of a **bigger** herd.",
        ask: "After 3 years, how much has the herd grown?",
        options: ["Exactly 15%", "A little more than 15%", "A little less than 15%"],
        right: 1,
        no: [
          "That would be 5% of the first herd every time. The herd keeps getting bigger.",
          null,
          "Each year adds 5% of a bigger number, so it is more.",
        ],
        why: "$1.05^3$ is about 1.158, so it grew by almost 16%.",
      },
    ],
  },
  {
    id: "m-exponential-functions-points",
    title: "From a table or points",
    steps: [
      {
        do: "choose",
        say: "The start is the value at $x = 0$. One step to the right shows the **factor**.",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "f(x)"],
          rows: [
            ["0", "5"],
            ["1", "15"],
            ["2", "45"],
          ],
        },
        ask: "Which rule gives this table?",
        options: ["$5(3)^x$", "$3(5)^x$", "$10x + 5$"],
        right: 0,
        no: [
          null,
          "At $x = 0$ that gives 3. The table starts at 5.",
          "At $x = 2$ that gives 25, not 45. The table multiplies, it does not add.",
        ],
        why: "5 times 3 is 15, and 15 times 3 is 45.",
      },
      {
        do: "choose",
        say: "No $x = 0$ in the table? Type the points in and press **Add Regression**.",
        text: "$(1, 18)$, $(2, 36)$ and $(4, 144)$ are on the graph of $y = a(b)^x$.",
        ask: "What do you pick from the menu?",
        options: ["Linear Regression", "Quadratic Regression", "Exponential Regression"],
        right: 2,
        no: [
          "Linear is $y = mx + b$. Here $x$ is in the exponent.",
          "Quadratic has $x^2$. Here $x$ is in the exponent.",
          null,
        ],
        why: "The calculator shows $a = 9$ and $b = 2$, so $y = 9(2)^x$.",
      },
    ],
  },
  {
    id: "m-exponential-functions-time",
    title: "The exponent counts the steps",
    steps: [
      {
        do: "choose",
        say: "One step can take longer than one hour. Divide the hours by the length of a step.",
        text: "300 bacteria. The number triples every 4 hours.",
        ask: "How many bacteria are there after $h$ hours?",
        options: ["$300(3)^{4h}$", "$300(3)^{\\frac{h}{4}}$", "$300(3)^{h}$"],
        right: 1,
        no: [
          "After 1 hour that has tripled 4 times. Multiplying by 4 is the wrong way around.",
          null,
          "That triples every hour.",
        ],
        why: "At $h = 4$ the exponent is 1: one step, 900 bacteria.",
      },
      {
        do: "fill",
        say: "Going back: one step is the time that makes the exponent **1**.",
        text: "$P(t) = 500(2)^{\\frac{t}{90}}$, with $t$ in minutes, doubles every [] minutes.",
        tiles: ["$2$", "$45$", "$90$"],
        right: 2,
        no: [
          "2 is the factor. Which $t$ makes $\\frac{t}{90}$ equal 1?",
          "At $t = 45$ the exponent is only $\\frac{1}{2}$.",
          null,
        ],
        why: "$\\frac{90}{90} = 1$, so after 90 minutes the 500 has doubled once.",
      },
    ],
  },
];

export default parts;
