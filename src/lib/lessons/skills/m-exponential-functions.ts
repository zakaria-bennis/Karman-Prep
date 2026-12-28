import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-exponential-functions",
  spot: "A percent that repeats (each year, every hour), the words doubles, triples, half-life, growth or decay, or a table whose outputs multiply. The choices are functions like $a(b)^t$.",
  rules: [
    "$y = a \\cdot b^x$",
    "$a$: the value at $x = 0$",
    "growth: $b = 1 + r$",
    "decay: $b = 1 - r$",
  ],
  figure: {
    kind: "plane",
    x: [-4, 5],
    y: [-1, 20],
    draw: [
      { exp: [4, 1.5], label: "b = 1.5", tone: "green" },
      { exp: [4, 0.5], label: "b = 0.5", tone: "red" },
      { point: [0, 4], label: "start, a = 4", tone: "gold" },
    ],
  },
  strategy: {
    name: "Start times factor",
    steps: [
      "Find the start, $a$: the value when time is 0.",
      "Turn the percent into a factor: $1 + r$ to grow, $1 - r$ to shrink.",
      "Raise the factor to the number of steps: $a \\cdot b^t$.",
      "A step longer than one unit of time? Divide the time by the length of a step.",
      "A table or points? Find the value at 0 and the factor for one step, or fit them on the calculator.",
    ],
  },
  tries: [
    {
      text: "A town has 2,000 people. Its population grows by 3% each year. Which function gives the population $t$ years from now?",
      choices: ["$2000(1.03)^t$", "$2000(0.03)^t$", "$2000(0.97)^t$", "$2000(1.3)^t$"],
      right: 0,
      why: "It grows, so add the percent to 1: $1 + 0.03 = 1.03$. Each year multiplies by 1.03 again, so $t$ goes in the exponent. $2000(1.3)^t$ is the **Percent as factor** trap: 1.3 means 30% growth, not 3%.",
      twin: {
        text: "A colony has 500 bacteria. It grows by 8% each hour. Which function gives the number of bacteria $t$ hours from now?",
        choices: ["$500(0.08)^t$", "$500(0.92)^t$", "$500(1.08)^t$", "$500(1.8)^t$"],
        right: 2,
        why: "It grows, so add the percent to 1: $1 + 0.08 = 1.08$. Each hour multiplies by 1.08 again, so $t$ goes in the exponent. $500(1.8)^t$ is the **Percent as factor** trap: 1.8 means 80% growth.",
      },
    },
    {
      text: "The table shows three values of $x$ and their corresponding values of $f(x)$, where $f$ is an exponential function. Which equation defines $f$?",
      figure: {
        kind: "data",
        chart: "table",
        head: ["x", "f(x)"],
        rows: [
          ["0", "12"],
          ["1", "30"],
          ["2", "75"],
        ],
      },
      choices: [
        "$f(x) = 18x + 12$",
        "$f(x) = 12(2.5)^x$",
        "$f(x) = 30(2.5)^x$",
        "$f(x) = 2.5(12)^x$",
      ],
      right: 1,
      why: "The start is $f(0) = 12$. One step multiplies by $\\frac{30}{12} = 2.5$, and $30 \\cdot 2.5 = 75$ too. So $f(x) = 12(2.5)^x$. $18x + 12$ is the **Treating it as linear** trap: it fits the first two rows and gives 48 at $x = 2$. $30(2.5)^x$ starts with the value at $x = 1$. $2.5(12)^x$ swaps the start and the factor.",
      twin: {
        text: "For the exponential function $f$, the table shows three values of $x$ and their corresponding values of $f(x)$. Which equation defines $f$?",
        figure: {
          kind: "data",
          chart: "table",
          head: ["x", "f(x)"],
          rows: [
            ["0", "80"],
            ["1", "60"],
            ["2", "45"],
          ],
        },
        choices: [
          "$f(x) = 80(0.75)^x$",
          "$f(x) = 80(0.25)^x$",
          "$f(x) = 60(0.75)^x$",
          "$f(x) = -20x + 80$",
        ],
        right: 0,
        why: "The start is $f(0) = 80$. One step multiplies by $\\frac{60}{80} = 0.75$, and $60 \\cdot 0.75 = 45$ too. So $f(x) = 80(0.75)^x$. $-20x + 80$ is the **Treating it as linear** trap: it fits the first two rows and gives 40 at $x = 2$. $80(0.25)^x$ uses the part that is lost, not the part that is kept. $60(0.75)^x$ starts with the value at $x = 1$.",
      },
    },
    {
      text: "A sample has a mass of 640 grams. Every 5 days, half of its mass is lost. Which function gives the mass of the sample, in grams, after $d$ days?",
      choices: [
        "$640(0.5)^{5d}$",
        "$640(0.5)^d$",
        "$640(5)^{\\frac{d}{2}}$",
        "$640(0.5)^{\\frac{d}{5}}$",
      ],
      right: 3,
      why: "The start is 640, and half is kept in each step, so the factor is 0.5. One step takes 5 days, so $d$ days hold $\\frac{d}{5}$ steps. Check: at $d = 5$ the exponent is 1, and the mass is 320 grams. $640(0.5)^{5d}$ and $640(0.5)^d$ are the **Time is not steps** trap: they halve the mass 5 times a day, or once a day. $640(5)^{\\frac{d}{2}}$ swaps the 5 days and the half.",
      twin: {
        text: "A newsletter has 90 readers. Every 4 months, the number of readers triples. Which function gives the number of readers after $m$ months?",
        choices: ["$90(4)^{\\frac{m}{3}}$", "$90(3)^{4m}$", "$90(3)^{\\frac{m}{4}}$", "$90(3)^m$"],
        right: 2,
        why: "The start is 90, and each step multiplies by 3. One step takes 4 months, so $m$ months hold $\\frac{m}{4}$ steps. Check: at $m = 4$ the exponent is 1, and there are 270 readers. $90(3)^{4m}$ and $90(3)^m$ are the **Time is not steps** trap: they triple 4 times a month, or once a month. $90(4)^{\\frac{m}{3}}$ swaps the 4 months and the tripling.",
      },
    },
  ],
  traps: [
    {
      name: "Percent as factor",
      text: "5% growth is the factor 1.05. It is not 0.05, and it is not 1.5. A 15% loss keeps 85%, so its factor is 0.85, not 0.15.",
    },
    {
      name: "Treating it as linear",
      text: "Growing 5% a year for 3 years is $1.05^3$, not 15%. Each change is taken of a new amount, so the steps go in the exponent.",
    },
    {
      name: "Time is not steps",
      text: "The exponent counts steps. When the number doubles every 3 hours, $h$ hours hold $\\frac{h}{3}$ steps, not $h$ and not $3h$.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Fit the points",
    steps: [
      "Add a table and enter the points: time in x1, value in y1.",
      "Press Add Regression and pick Exponential Regression from the menu.",
      "Read $a$, the start, and $b$, the factor for each step.",
      "To check, type the rule you found. Its curve passes through the points.",
    ],
    type: ["y = 10000(0.8)^x"],
    note: "A machine worth 8,000 dollars after 1 year, 6,400 after 2 years and 4,096 after 4 years gives $a = 10000$ and $b = 0.8$. When the start and the percent are given in words, by hand is faster.",
  },
  quiz: [
    {
      text: "When $x = 0$, the value of $y$ is 250. The value of $y$ decreases by 4% for every increase of 1 in the value of $x$. Which equation represents this situation?",
      choices: ["$y = 250(0.04)^x$", "$y = 250(1.04)^x$", "$y = 0.96(250)^x$", "$y = 250(0.96)^x$"],
      right: 3,
      why: "The start is 250. A decrease of 4% keeps 96%, so the factor is $1 - 0.04 = 0.96$. The tempting 0.04 is the **Percent as factor** trap: it keeps only 4% in each step. 1.04 grows by 4%. $0.96(250)^x$ swaps the start and the factor.",
      subject: "math",
    },
    {
      text: "A lake has 750 fish, and the number of fish drops by 6% each year. What should you do first to write a model for the number of fish after $t$ years?",
      choices: [
        "Turn 6% into the factor $1 - 0.06 = 0.94$.",
        "Turn 6% into the factor $0.06$.",
        "Turn 6% into the factor $1.06$.",
        "Find 6% of 750, which is 45, and subtract $45t$.",
      ],
      right: 0,
      why: "The start is 750, and a 6% drop keeps 94%, so the factor is 0.94 and the model is $750(0.94)^t$. The factor 0.06 is the **Percent as factor** trap: it would leave only 6% each year. 1.06 is growth, not a drop. Subtracting $45t$ is the **Treating it as linear** trap: after the first year, 6% is taken of fewer than 750 fish.",
      subject: "math",
    },
    {
      text: "The function $N(t) = 900(1.4)^{\\frac{t}{3}}$ gives the number of bacteria in a dish after $t$ hours. The number of bacteria increases by 40% every $k$ hours. What is the value of $k$?",
      choices: ["$\\frac{1}{3}$", "$1$", "$3$", "$40$"],
      right: 2,
      why: "Multiplying by 1.4 once is an increase of 40%. That happens once when the exponent is 1, and $\\frac{t}{3} = 1$ at $t = 3$. So $k = 3$. The tempting $\\frac{1}{3}$ is the exponent after 1 hour, not the length of a step. 1 would need the exponent $t$, the **Time is not steps** trap. 40 is the percent, not a number of hours.",
      subject: "math",
    },
    {
      text: "Which situation is best modeled by an exponential function?",
      choices: [
        "A gym gains 40 new members each month.",
        "A plant grows 2 centimeters each week.",
        "A taxi charges 3 dollars plus 2 dollars per mile.",
        "A savings account earns 3% interest each year on its balance.",
      ],
      right: 3,
      why: "Exponential means the same factor every step, and 3% of a growing balance multiplies it by 1.03 each year. The tempting gym also grows each month, but by the same 40 members: adding a fixed amount is linear, and missing that is the **Treating it as linear** trap. The plant adds a fixed 2 centimeters, and the taxi adds a fixed 2 dollars per mile, so both are linear too.",
      subject: "math",
    },
    {
      text: "A town had 800 people in 2020. Its population grows by 10% every 2 years. Which function gives the population $t$ years after 2020?",
      choices: ["$800(1.05)^t$", "$800(1.1)^{\\frac{t}{2}}$", "$800(1.1)^t$", "$800(1.1)^{2t}$"],
      right: 1,
      why: "The start is 800 and the factor is 1.1, but it applies once every 2 years. In $t$ years there are $\\frac{t}{2}$ steps, so the model is $800(1.1)^{\\frac{t}{2}}$. Check: at $t = 2$ it gives $800(1.1) = 880$. The tempting $800(1.05)^t$ splits 10% into 5% a year, Treating it as linear. $800(1.1)^t$ grows every year, and $800(1.1)^{2t}$ grows twice a year.",
      subject: "math",
    },
  ],
};

export default lesson;
