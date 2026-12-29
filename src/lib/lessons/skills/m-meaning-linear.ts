import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-meaning-linear",
  spot: "A story with a finished linear equation or function, and the words best interpretation, what does the number represent, or what does the term mean.",
  rules: [
    "Number times the letter (the slope): change for each one",
    "Number alone (the $y$-intercept): value at 0",
    "Number and letter together: one total",
  ],
  figure: {
    kind: "plane",
    x: [0, 6],
    y: [0, 60],
    xLabel: "movies rented",
    yLabel: "cost (dollars)",
    draw: [
      { line: [6, 20], label: "y = 20 + 6x", tone: "blue" },
      { point: [0, 20], label: "at 0 movies: 20", tone: "gold" },
      { segment: [3, 38, 4, 38], label: "1 movie", tone: "warm" },
      { segment: [4, 38, 4, 44], label: "+6 dollars", tone: "green" },
    ],
  },
  strategy: {
    name: "Letter, place, units",
    steps: [
      "Say what each letter counts, with its unit.",
      "Find the place of the number: times a letter, alone, or the whole term.",
      "Times a letter is the change for each one. Alone is the value when the letter is 0.",
      "Read the choices for the units: dollars for each hour is not the same as dollars.",
    ],
  },
  tries: [
    {
      text: "The equation $h = 12 + 3w$ gives the height $h$, in inches, of a sunflower $w$ weeks after it was planted in a garden. What is the best interpretation of 3 in this context?",
      choices: [
        "The height of the sunflower, in inches, when it was planted in the garden",
        "The number of weeks the sunflower takes to grow 1 inch",
        "The increase in the height of the sunflower, in inches, each week",
        "The height of the sunflower, in inches, after 1 week",
      ],
      right: 2,
      why: "The 3 multiplies $w$, the number of weeks, so the height goes up 3 inches each week. The height when it was planted is 12, the **Rate or start** trap. After 1 week the height is $12 + 3 = 15$ inches, not 3.",
      twin: {
        text: "The equation $m = 250 - 40d$ gives the amount $m$, in dollars, left in a travel budget after $d$ days of a trip. What is the best interpretation of 40 in this context?",
        choices: [
          "The decrease in the budget, in dollars, each day",
          "The amount in the budget, in dollars, when the trip began",
          "The amount left in the budget, in dollars, after 1 day",
          "The number of days until the budget is empty",
        ],
        right: 0,
        why: "The 40 multiplies $d$, the number of days, and the sign is a minus, so 40 dollars leave the budget each day. The amount when the trip began is 250, the **Rate or start** trap. After 1 day, $250 - 40 = 210$ dollars are left.",
      },
    },
    {
      text: "The equation $18x + 25y = 940$ describes one day at an art studio, where $x$ is the number of children's classes sold, $y$ is the number of adult classes sold, and 940 is the total sales, in dollars. What does $25y$ represent?",
      choices: [
        "The price, in dollars, of one adult class",
        "The total sales, in dollars, from adult classes",
        "The number of adult classes sold",
        "The total sales, in dollars, from all classes",
      ],
      right: 1,
      why: "$y$ counts the adult classes, and 25 is the price of one. Price times how many is the money from all the adult classes. The price of one class is 25 alone, the **Part of the term** trap. The number of classes is $y$ alone.",
      twin: {
        text: "The equation $6a + 9b = 510$ describes a delivery, where $a$ is the number of small crates, $b$ is the number of large crates, and 510 is the total weight, in pounds. What does $6a$ represent?",
        choices: [
          "The weight, in pounds, of one small crate",
          "The number of small crates in the delivery",
          "The total weight, in pounds, of the delivery",
          "The total weight, in pounds, of the small crates",
        ],
        right: 3,
        why: "$a$ counts the small crates, and 6 is the weight of one. Weight times how many is the weight of all the small crates together. The weight of one crate is 6 alone, the **Part of the term** trap. The number of crates is $a$ alone.",
      },
    },
  ],
  traps: [
    {
      name: "Rate or start",
      text: "In $C = 20 + 6x$, the 6 is paid for each movie, and the 20 is paid with 0 movies. The choices nearly always offer both meanings.",
    },
    {
      name: "Part of the term",
      text: "In $15h$, the 15 is dollars for one hour, $h$ is the hours, and $15h$ is the dollars for all the hours. Check which of the three the question names.",
    },
    {
      name: "Units upside down",
      text: "In $C = 6x$, the 6 is dollars for each movie, not movies for each dollar. The unit of the answer comes first, and the unit of the letter comes after each.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Try 0, then 1",
    steps: [
      "Define the model on its own line.",
      "Type f(0). The result is the starting value.",
      "Type f(1). The change from f(0) to f(1) is the number that multiplies $x$.",
      "Match the two results to the words in the choices.",
    ],
    type: ["f(x)=20+6x", "f(0)", "f(1)"],
    note: "The screen shows 20, then 26. So 20 is the start and 6 is the change for each one. Once you know where each number sits, reading the equation is faster.",
  },
  quiz: [
    {
      text: "The function $V(m) = 900 - 15m$ gives the number of gallons of water left in a pool $m$ minutes after a pump is turned on. What is the best interpretation of 900 in this context?",
      choices: [
        "The number of gallons the pump removes each minute",
        "The number of gallons in the pool when the pump is turned on",
        "The number of minutes until the pool is empty",
        "The number of gallons left after 1 minute",
      ],
      right: 1,
      why: "The 900 stands alone, so it is the value when $m = 0$: the water in the pool when the pump is turned on. The gallons removed each minute are 15, the **Rate or start** trap. The pool is empty when $900 - 15m = 0$, after 60 minutes. After 1 minute, 885 gallons are left.",
      subject: "math",
    },
    {
      text: "A print shop charges a setup fee plus a price for each poster. The total cost of $n$ posters is $C = 4n + 35$ dollars. Which part of the equation is the cost, in dollars, of the posters without the setup fee?",
      choices: ["$4$", "$35$", "$n$", "$4n$"],
      right: 3,
      why: "$4n$ is 4 dollars for each poster times the number of posters, so $4n$ is the cost of all the printing. The 4 alone is the cost of one poster, the **Part of the term** trap. The 35 is the setup fee, paid even with 0 posters. $n$ is a number of posters, not dollars.",
      subject: "math",
    },
    {
      text: "The equation $y = 2.4x + 55$ models the height $y$, in inches, of a child $x$ years after the child's tenth birthday. Which statement best interprets 2.4 in this context?",
      choices: [
        "For each year after the tenth birthday, the child's height increases by 2.4 inches.",
        "For each inch the child grows, 2.4 years pass.",
        "The child was 2.4 inches tall on the tenth birthday.",
        "The child's height was 2.4 inches greater at age 10 than at birth.",
      ],
      right: 0,
      why: "The 2.4 multiplies $x$, the years, so the height changes by 2.4 inches for each year. Years for each inch is the **Units upside down** trap. On the tenth birthday $x = 0$, and the height was 55 inches. The model says nothing about the height at birth, because $x$ starts at age 10.",
      subject: "math",
    },
    {
      text: "The function $D(t) = 310 - 62t$ gives a driver's distance, in miles, from home $t$ hours after leaving a hotel. What is the best interpretation of $D(3) = 124$?",
      choices: [
        "The driver travels 124 miles in 3 hours.",
        "The driver is 3 miles from home after 124 hours.",
        "Three hours after leaving the hotel, the driver is 124 miles from home.",
        "The driver gets 124 miles closer to home every 3 hours.",
      ],
      right: 2,
      why: "The 3 is inside the parentheses, so 3 is the time, in hours. The 124 is what $D$ equals, so 124 is the distance from home. In 3 hours the driver travels $62 \\cdot 3 = 186$ miles, not 124, and the driver gets 186 miles closer to home. Swapping the two numbers makes 124 a number of hours.",
      subject: "math",
    },
    {
      text: "The equation $P = 0.05c + 12$ gives the monthly price $P$, in dollars, of a phone plan when $c$ text messages are sent. Which statement is true about the plan?",
      choices: [
        "Every 100 text messages add 0.05 dollars to the price.",
        "Every 100 text messages add 5 dollars to the price.",
        "Every 100 text messages add 17 dollars to the price.",
        "Every 20 text messages add 12 dollars to the price.",
      ],
      right: 1,
      why: "One message adds 0.05 dollars, so 100 messages add $0.05 \\cdot 100 = 5$ dollars. Adding 0.05 dollars is the change for one message, not for 100. The 17 is $5 + 12$, the whole price for 100 messages, but the 12 is paid only once. It is the price with 0 messages, the **Rate or start** trap.",
      subject: "math",
    },
  ],
};

export default lesson;
