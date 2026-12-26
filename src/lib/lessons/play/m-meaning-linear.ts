import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-meaning-linear-place",
    title: "Times the letter is the change. Alone is the start",
    steps: [
      {
        do: "sort",
        say: "A number's **place** in the equation tells you its job.",
        ask: "Is the number the change for each one, or the value at zero?",
        bins: ["For each one", "At zero"],
        cards: [
          {
            text: "The 6 in $C = 20 + 6x$",
            bin: 0,
            no: "The 6 multiplies $x$, so it counts again for each one.",
          },
          {
            text: "The 20 in $C = 20 + 6x$",
            bin: 1,
            no: "Put in $x = 0$. The 20 is all that is left.",
          },
          {
            text: "The 80 in $L = 80 - 5t$",
            bin: 1,
            no: "The 80 stands alone. At $t = 0$, $L$ is 80.",
          },
          {
            text: "The 5 in $L = 80 - 5t$",
            bin: 0,
            no: "The 5 multiplies $t$, so 5 is lost for each one.",
          },
        ],
        why: "A number times the letter is the change. A number alone is the start.",
      },
      {
        do: "move",
        say: "A river is 3 feet deep at noon and rises 2 feet each hour.",
        ask: "Move the line to show the depth, $y$, after $x$ hours.",
        scene: { kind: "line", x: [-1, 5], y: [-1, 11], from: [1, 6], to: [2, 3] },
        no: "At 0 hours the depth is 3. One hour later the depth is 2 more.",
        why: "$y = 3 + 2x$. The 3 is the depth at noon, and the 2 is the rise each hour.",
      },
      {
        do: "choose",
        say: "A **minus** in front of the change means the amount goes down.",
        text: "$G = 14 - 0.04m$ gives the gallons of gas left after $m$ miles.",
        ask: "What does the 0.04 mean?",
        options: [
          "The car uses 0.04 gallon for each mile.",
          "The car goes 0.04 mile for each gallon.",
          "There is 0.04 gallon left at the end.",
        ],
        right: 0,
        no: [
          null,
          "The units are upside down. $G$ is in gallons, and $m$ counts miles.",
          "The 0.04 multiplies the miles, so it is a change, not an amount left.",
        ],
        why: "$G$ is in gallons and $m$ is in miles, so the 0.04 is gallons for each mile.",
      },
    ],
  },
  {
    id: "m-meaning-linear-term",
    title: "A number and its letter make one total",
    steps: [
      {
        do: "tap",
        say: "A repair costs 40 dollars plus 15 dollars for each hour, $h$.",
        ask: "Tap the part that is the cost of **all** the hours.",
        text: "$C$ / $=$ / $40$ / $+$ / {$15h$}",
        no: "Take the price of one hour together with the number of hours.",
        why: "$15h$ is 15 dollars times the hours. With 3 hours, $15h$ is 45 dollars.",
      },
      {
        do: "choose",
        say: "The same reading works with two letters.",
        text: "$9x + 14y = 500$: a shop sold $x$ mugs and $y$ bowls for 500 dollars in all.",
        ask: "What does $14y$ mean?",
        options: [
          "The price of one bowl",
          "The number of bowls sold",
          "The money from all the bowls",
        ],
        right: 2,
        no: [
          "The price of one bowl is 14 alone. Here the 14 is multiplied by $y$.",
          "The number of bowls is $y$ alone.",
          null,
        ],
        why: "Dollars for one bowl, times the number of bowls, is the money from the bowls.",
      },
      {
        do: "choose",
        say: "Now only the **number** in front of the letter.",
        text: "$9x + 14y = 500$: a shop sold $x$ mugs and $y$ bowls for 500 dollars in all.",
        ask: "What does the 9 mean?",
        options: [
          "The shop sold 9 mugs.",
          "Each mug cost 9 dollars.",
          "All the mugs cost 9 dollars.",
        ],
        right: 1,
        no: [
          "The number of mugs is $x$. The 9 multiplies that number.",
          null,
          "The money from all the mugs is $9x$. The 9 is for one.",
        ],
        why: "The 9 counts once for each mug, so 9 dollars is the price of one mug.",
      },
    ],
  },
  {
    id: "m-meaning-linear-units",
    title: "Say the sentence with its units",
    steps: [
      {
        do: "work",
        say: "Build the meaning one piece at a time.",
        text: "$T = 59 - 3.5k$ is the air temperature, in degrees, $k$ kilometers up. What does 3.5 mean?",
        lines: [
          {
            say: "What does $k$ count?",
            show: "kilometers up",
            wrong: ["degrees"],
            no: ["The degrees are $T$, what comes out."],
          },
          {
            say: "What does the 3.5 do?",
            show: "changes $T$ for each kilometer",
            wrong: ["gives $T$ on the ground"],
            no: ["On the ground $k = 0$, and $T$ is 59."],
          },
          {
            say: "Up or down?",
            show: "$T$ drops 3.5 degrees for each kilometer up",
            wrong: ["$T$ rises 3.5 degrees for each kilometer up"],
            no: ["The sign in front of $3.5k$ is a minus."],
          },
        ],
        why: "The letter, the job, the direction. Together they make the whole sentence.",
      },
      {
        do: "fill",
        say: "The change for each one can be scaled up.",
        text: "$C = 0.15m + 20$ is the cost of $m$ miles. Every 100 miles add [] dollars.",
        tiles: ["$0.15$", "$15$", "$35$"],
        right: 1,
        no: [
          "0.15 dollars is what one mile adds. Here there are 100 miles.",
          null,
          "The 20 dollars are paid once. They are not added again every 100 miles.",
        ],
        why: "$0.15 \\cdot 100 = 15$. The 20 is only the start.",
      },
      {
        do: "choose",
        say: "In $f(4) = 53$, the 4 goes in and the 53 comes out.",
        text: "$f(d)$ is the number of pages Omar has read after $d$ days. What does $f(4) = 53$ mean?",
        options: [
          "Omar reads 53 pages every 4 days.",
          "After 53 days, Omar has read 4 pages.",
          "After 4 days, Omar has read 53 pages.",
        ],
        right: 2,
        no: [
          "One pair is one moment. Omar may have started with some pages already read.",
          "The number inside the parentheses is the days.",
          null,
        ],
        why: "Days go in, pages come out.",
      },
    ],
  },
];

export default parts;
