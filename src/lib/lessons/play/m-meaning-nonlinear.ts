import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-meaning-nonlinear-statement",
    title: "Input first, then output",
    steps: [
      {
        do: "tap",
        say: "$h(t)$ is a ball's height in feet, $t$ seconds after a kick. $h(2) = 48$.",
        ask: "The input stands inside the parentheses. Tap the number of **seconds**.",
        text: "$h($ {$2$} $)$ $=$ $48$",
        no: "48 is the output, the height. The input is inside the parentheses.",
        why: "The input $t$ is a time, so 2 is in seconds. The output 48 is in feet.",
      },
      {
        do: "build",
        say: "Say the input with its unit, then the output with its unit.",
        ask: "What does $h(2) = 48$ mean?",
        tiles: [
          "2 seconds after the kick",
          "the ball's height is",
          "48 feet",
          "48 seconds after the kick",
          "2 feet",
        ],
        use: 3,
        also: [[1, 2, 0]],
        no: "2 is the input, a time in seconds. 48 is the output, a height in feet.",
        why: "One input, one output, one moment. The statement says nothing about other times.",
      },
      {
        do: "choose",
        say: "Take each unit from the story, word for word.",
        text: "$P(n)$ is a shop's profit, in thousands of dollars, from selling $n$ hundred posters. $P(6) = 14$.",
        ask: "What does $P(6) = 14$ mean?",
        options: [
          "Selling 6 posters makes a profit of 14 dollars.",
          "Selling 600 posters makes a profit of 14,000 dollars.",
          "Selling 1,400 posters makes a profit of 6,000 dollars.",
        ],
        right: 1,
        no: [
          "$n$ counts hundreds of posters, and $P(n)$ counts thousands of dollars.",
          null,
          "6 is the input, so 6 goes with the posters.",
        ],
        why: "6 hundred posters, 14 thousand dollars.",
      },
      {
        do: "choose",
        say: "A point $(a, b)$ on the graph of $y = h(t)$ says $h(a) = b$.",
        text: "$h(t)$ is the ball's height in feet, $t$ seconds after the kick. Its graph passes through $(4, 0)$.",
        ask: "What does the point $(4, 0)$ mean?",
        options: [
          "The ball is kicked from a height of 4 feet.",
          "The ball is 4 feet high for 0 seconds.",
          "The ball is on the ground 4 seconds after the kick.",
        ],
        right: 2,
        no: [
          "At the kick the time is 0. Here the time is 4 and the height is 0.",
          "The first number is the time and the second is the height.",
          null,
        ],
        why: "The time is 4 seconds, and the height is 0 feet: the ground.",
      },
    ],
  },
  {
    id: "m-meaning-nonlinear-quadratic",
    title: "The numbers in a quadratic model",
    steps: [
      {
        do: "choose",
        say: "The number with no variable is the output when the input is **0**.",
        text: "$h(t) = -5t^2 + 20t + 3$ is a ball's height in meters, $t$ seconds after a throw.",
        ask: "What does the 3 mean?",
        options: [
          "The ball's height at the throw, in meters",
          "The ball's greatest height, in meters",
          "The time when the ball lands, in seconds",
        ],
        right: 0,
        no: [
          null,
          "The ball rises after the throw, so its greatest height is above 3.",
          "3 is an output, so 3 is a height in meters, not a time.",
        ],
        why: "$h(0) = 0 + 0 + 3$. At the throw, $t = 0$ and the ball is 3 meters high.",
      },
      {
        do: "choose",
        say: "Vertex form shows the greatest or least output, and **where** it happens.",
        text: "$h(t) = -5(t - 2)^2 + 23$ is the same ball's height.",
        figure: {
          kind: "plane",
          x: [0, 5],
          y: [0, 28],
          xLabel: "seconds",
          yLabel: "meters",
          draw: [
            { parabola: [-5, 2, 23], tone: "warm" },
            { point: [2, 23], label: "(2, 23)" },
          ],
        },
        ask: "What do the 2 and the 23 mean?",
        options: [
          "The ball lands 23 seconds after the throw, 2 meters away.",
          "The ball is highest, at 23 meters, 2 seconds after the throw.",
          "The ball is thrown from 23 meters and lands after 2 seconds.",
        ],
        right: 1,
        no: [
          "23 is an output, so 23 is a height in meters.",
          null,
          "The throw is at $t = 0$, and $h(0) = 3$. The 23 belongs to $t = 2$.",
        ],
        why: "The vertex is $(2, 23)$: the time 2, the greatest height 23.",
      },
      {
        do: "choose",
        say: "In an area, each factor is a **side**.",
        text: "$A(w) = w(w + 9)$ is the area of a rectangle, in square inches. Its width is $w$ inches.",
        ask: "What does $w + 9$ mean?",
        options: [
          "The area, in square inches",
          "The perimeter, in inches",
          "The length, in inches",
        ],
        right: 2,
        no: [
          "The area is the whole product, $w(w + 9)$.",
          "The perimeter adds all four sides. Here two sides are multiplied.",
          null,
        ],
        why: "Width times length is the area, so $w + 9$ is the length: 9 inches more than the width.",
      },
    ],
  },
  {
    id: "m-meaning-nonlinear-exponential",
    title: "The numbers in an exponential model",
    steps: [
      {
        do: "sort",
        say: "The number in front is the start. The base tells the change in each step.",
        ask: "What does the number tell you?",
        bins: ["The start", "The change"],
        cards: [
          {
            text: "$500$ in $500(1.04)^t$",
            bin: 0,
            no: "At $t = 0$ the power is 1, so the value is 500.",
          },
          {
            text: "$1.04$ in $500(1.04)^t$",
            bin: 1,
            no: "Each step multiplies by 1.04: 4% more.",
          },
          { text: "$0.7$ in $90(0.7)^t$", bin: 1, no: "Each step multiplies by 0.7: 30% less." },
          {
            text: "$90$ in $90(0.7)^t$",
            bin: 0,
            no: "At $t = 0$ the power is 1, so the value is 90.",
          },
        ],
        why: "Above 1, the part over 1 is **added**: 1.04 adds 4%. Below 1, the base is the part that is **kept**: 0.7 keeps 70%.",
      },
      {
        do: "choose",
        say: "A base below 1 is the part that is **kept**, not the part that is lost.",
        text: "A car is worth $V(t) = 18{,}000(0.85)^t$ dollars after $t$ years.",
        ask: "How much of its value does the car lose each year?",
        options: ["$85\\%$", "$15\\%$", "$0.85\\%$"],
        right: 1,
        no: [
          "The car keeps 85% each year. How much is lost?",
          null,
          "0.85 is 85%, and 85% is the part the car keeps.",
        ],
        why: "The car keeps 85% and loses the other 15%.",
      },
      {
        do: "choose",
        say: "The exponent counts the **steps**. Here there are 4 steps in each year.",
        text: "$B(t) = 1{,}000(1.01)^{4t}$ is the money in an account, in dollars, after $t$ years.",
        ask: "What does $(1.01)^{4t}$ tell you?",
        options: [
          "The balance grows by 1% every 3 months.",
          "The balance grows by 1% every 4 years.",
          "The balance grows by 4% every month.",
        ],
        right: 0,
        no: [
          null,
          "After 4 years the exponent is 16, so 1% has been added 16 times, not once.",
          "The base 1.01 means 1%. The 4 is the number of steps in a year.",
        ],
        why: "4 steps in 12 months is one step every 3 months.",
      },
    ],
  },
];

export default parts;
