import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-meaning-nonlinear",
  spot: "A model of a real situation and the words best interpretation, or what does this mean in this context. The question is about a statement like $f(4) = 90$, a point on the graph, or one number in the rule.",
  rules: [
    "$f(a) = b$: input $a$, output $b$",
    "$(a, b)$ on the graph: $f(a) = b$",
    "$a(x - h)^2 + k$: greatest or least value $k$, at $h$",
    "$a \\cdot b^x$: start $a$, change $b$",
  ],
  figure: {
    kind: "plane",
    x: [0, 5],
    y: [0, 28],
    xLabel: "seconds",
    yLabel: "meters",
    draw: [
      { parabola: [-5, 2, 23], tone: "warm" },
      { point: [0, 3], label: "start: 3 m", tone: "blue" },
      { point: [2, 23], label: "highest: 23 m", tone: "green" },
    ],
  },
  strategy: {
    name: "Input, output, units",
    steps: [
      "Find in the story what the input counts and what the output counts, each with its unit.",
      "For $f(a) = b$ or a point $(a, b)$: say the input $a$ first, then the output $b$.",
      "For one number in the rule: ask where it shows up. At input 0? At the vertex? In every step?",
      "Cross out each choice that swaps input and output, or that says something about a change when only one moment is given.",
    ],
  },
  tries: [
    {
      text: "The function $W(t) = 3(10 - t)^2$ gives the amount of water in a tank, in gallons, $t$ minutes after the tank starts to drain, where $0 \\le t \\le 10$. Which is the best interpretation of $W(6) = 48$ in this context?",
      choices: [
        "48 minutes after the tank starts to drain, 6 gallons of water are in the tank.",
        "6 minutes after the tank starts to drain, 48 gallons of water are in the tank.",
        "During the first 6 minutes, 48 gallons of water drain from the tank.",
        "The tank loses 48 gallons of water every 6 minutes.",
      ],
      right: 1,
      why: "The input 6 is $t$, a time in minutes. The output 48 is the amount of water in the tank, in gallons. Saying 48 minutes is the **Swapped input and output** trap. The two choices about draining are the **Moment read as change** trap: the tank starts with $W(0) = 300$ gallons, so 252 gallons drain in the first 6 minutes.",
      twin: {
        text: "The function $N(w) = 200(1.5)^w$ gives the number of members of an online club $w$ weeks after the club opens. Which is the best interpretation of $N(2) = 450$ in this context?",
        choices: [
          "The club gains 450 members every 2 weeks.",
          "450 weeks after the club opens, the club has 2 members.",
          "During the first 2 weeks, 450 members join the club.",
          "2 weeks after the club opens, the club has 450 members.",
        ],
        right: 3,
        why: "The input 2 is $w$, a number of weeks. The output 450 is the number of members at that time. Saying 450 weeks is the **Swapped input and output** trap. The two choices about gaining and joining are the **Moment read as change** trap: the club opens with $N(0) = 200$ members, so 250 members join in the first 2 weeks.",
      },
    },
    {
      text: "The function $p$ gives a theater's daily profit, in dollars, when the price of a ticket is $x$ dollars. The graph of $y = p(x)$ passes through the point $(22, 0)$. Which is the best interpretation of this point?",
      choices: [
        "When the price of a ticket is 22 dollars, the daily profit is 0 dollars.",
        "When tickets are free, the daily profit is 22 dollars.",
        "When the price of a ticket is 22 dollars, the theater sells 0 tickets.",
        "The greatest daily profit is 22 dollars.",
      ],
      right: 0,
      why: "The first number is the input, the price: 22 dollars. The second number is the output, the profit: 0 dollars. Free tickets would be the price 0, the **Swapped input and output** trap. $p(x)$ counts dollars of profit, not tickets. The greatest profit would be an output, and here the output is 0.",
      twin: {
        text: "The function $h$ gives the height of a balloon above the ground, in feet, $x$ minutes after noon. The graph of $y = h(x)$ passes through the point $(0, 35)$. Which is the best interpretation of this point?",
        choices: [
          "35 minutes after noon, the balloon is on the ground.",
          "The balloon rises 35 feet every minute.",
          "At noon, the balloon is 35 feet above the ground.",
          "The greatest height of the balloon is 35 feet.",
        ],
        right: 2,
        why: "The first number is the input: 0 minutes after noon, so noon. The second number is the output: a height of 35 feet. Saying 35 minutes is the **Swapped input and output** trap. Rising 35 feet every minute is the **Moment read as change** trap. One point at noon does not say what the greatest height is.",
      },
    },
    {
      text: "The function $h(t) = -16(t - 3)^2 + 150$ gives the height of a firework above the ground, in feet, $t$ seconds after it is launched. Which is the best interpretation of the number 150 in this context?",
      choices: [
        "The height of the firework, in feet, when it is launched",
        "The time, in seconds, when the firework is highest",
        "The greatest height of the firework, in feet",
        "The number of seconds the firework is in the air",
      ],
      right: 2,
      why: "The rule is in vertex form, and the $-16$ makes the curve open down. So the vertex $(3, 150)$ is the highest point: the greatest height is 150 feet, 3 seconds after launch. At launch, $t = 0$ and the height is $-16(9) + 150 = 6$ feet. 150 is an output, so 150 is in feet, never in seconds.",
      twin: {
        text: "The function $R(p) = -4(p - 25)^2 + 2{,}500$ gives a shop's daily revenue, in dollars, when the price of a scarf is $p$ dollars. Which is the best interpretation of the number 25 in this context?",
        choices: [
          "The price, in dollars, that gives the greatest daily revenue",
          "The greatest daily revenue, in dollars",
          "The number of scarves the shop sells each day",
          "The daily revenue, in dollars, when the scarves are free",
        ],
        right: 0,
        why: "The rule is in vertex form, and the $-4$ makes the curve open down. So the vertex $(25, 2500)$ is the highest point: the revenue is greatest at a price of 25 dollars. The greatest revenue itself is 2,500 dollars, the output. $p$ is a price, not a number of scarves. Free scarves mean $p = 0$, and $R(0) = -4(625) + 2{,}500 = 0$.",
      },
    },
  ],
  traps: [
    {
      name: "Swapped input and output",
      text: "In $f(4) = 90$, the 4 goes with the input and the 90 goes with the output. A choice with the same two numbers swapped is almost always there.",
    },
    {
      name: "Moment read as change",
      text: "$f(4) = 90$ says how much there is at 4. It does not say that 90 were added in 4 steps, or that 90 are added in every step.",
    },
    {
      name: "Keep, not lose",
      text: "A base of 0.85 means 85% is kept in each step, so 15% is lost. A base of 1.08 means 8% is added.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Try a choice with numbers",
    steps: [
      "Most of these questions need no calculator. Read the units in the story first.",
      "Not sure what a number in the rule means? Type the rule and look at the graph.",
      "Click the point on the y-axis to see the start, and the top or bottom point to see the greatest or least value.",
    ],
    type: ["y = -5(x - 2)^2 + 23"],
    note: "The graph crosses the y-axis at (0, 3) and has its highest point at (2, 23). So 3 is the height at the start, and 23 is the greatest height.",
  },
  quiz: [
    {
      text: "The function $T$ gives the temperature of a bowl of soup, in degrees Fahrenheit, $m$ minutes after the soup is served. The graph of $y = T(m)$ passes through the point $(10, 140)$. What does this point mean?",
      choices: [
        "The soup cools by 140 degrees in 10 minutes.",
        "The soup cools by 10 degrees every 140 minutes.",
        "140 minutes after the soup is served, its temperature is 10 degrees.",
        "10 minutes after the soup is served, its temperature is 140 degrees.",
      ],
      right: 3,
      why: "The point $(10, 140)$ says $T(10) = 140$: at 10 minutes, the temperature is 140 degrees. The tempting choice about cooling by 140 degrees is the **Moment read as change** trap: 140 is a temperature, not a drop in temperature. Saying 140 minutes is the **Swapped input and output** trap. Cooling by 10 degrees every 140 minutes makes both mistakes.",
      subject: "math",
    },
    {
      text: "The number of visitors to a website $w$ weeks after it opens is modeled by $N(w) = 900(1.08)^w$. By what percent does the number of visitors grow each week?",
      choices: ["$0.08\\%$", "$8\\%$", "$80\\%$", "$108\\%$"],
      right: 1,
      why: "The base is 1.08, so each week the number is multiplied by 1.08. That keeps all of the visitors and adds $1.08 - 1 = 0.08$, which is 8%. The tempting 108% reads the whole base as the change, the same slip as Keep, not lose. $0.08\\%$ forgets to turn the decimal into a percent, and 80% moves the decimal point one place too far.",
      subject: "math",
    },
    {
      text: "The function $C(n)$ gives the cost, in hundreds of dollars, of printing $n$ thousand flyers. What does $C(3) = 5$ mean?",
      choices: [
        "Printing 3 flyers costs 5 dollars.",
        "Printing 5,000 flyers costs 300 dollars.",
        "Printing 3,000 flyers costs 500 dollars.",
        "Each group of 1,000 flyers costs 500 dollars.",
      ],
      right: 2,
      why: "The input 3 counts thousands of flyers: 3,000. The output 5 counts hundreds of dollars: 500. 3 flyers for 5 dollars leaves out both units. Printing 5,000 flyers is the **Swapped input and output** trap. 500 dollars is the cost of all 3,000 flyers, not of each 1,000.",
      subject: "math",
    },
    {
      text: "The function $h(x) = -0.5x^2 + 4x + 10$ gives the height of a drone above the ground, in meters, $x$ seconds after a timer starts, where $0 \\le x \\le 8$. What does the number 10 mean in this context?",
      choices: [
        "The drone's height, in meters, when the timer starts",
        "The drone's greatest height, in meters",
        "The number of seconds until the drone lands",
        "The number of meters the drone rises each second",
      ],
      right: 0,
      why: "The 10 has no $x$, so it is the output when $x = 0$: $h(0) = 10$. The timer starts at $x = 0$, so the drone is 10 meters high at that moment. The greatest height is at $x = 4$, where $h(4) = -8 + 16 + 10 = 18$. 10 is an output, so 10 is in meters, not in seconds. The drone does not rise by the same amount each second, because the rule has $x^2$.",
      subject: "math",
    },
    {
      text: "The function $V(t) = 26{,}000(0.8)^t$ gives the value of a truck, in dollars, $t$ years after it is bought. Which is the best interpretation of the statement that $V(3)$ is approximately 13,300?",
      choices: [
        "The truck loses about 13,300 dollars of its value every 3 years.",
        "3 years after the truck is bought, its value is about 13,300 dollars.",
        "The truck loses about 13,300 dollars of its value in the first 3 years.",
        "The value of the truck is 3 times as great after about 13,300 years.",
      ],
      right: 1,
      why: "The input 3 is a number of years, and the output is the value at that time: $26{,}000(0.8)^3 = 13{,}312$, about 13,300 dollars. The two choices about losing are the **Moment read as change** trap: in the first 3 years the truck loses $26{,}000 - 13{,}312$, which is 12,688 dollars. A choice with 13,300 years puts the output in the place of the input, the **Swapped input and output** trap.",
      subject: "math",
    },
  ],
};

export default lesson;
