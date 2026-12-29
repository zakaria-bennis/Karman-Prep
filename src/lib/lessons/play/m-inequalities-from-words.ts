import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-inequalities-from-words-sign",
    title: "Which sign do the words mean?",
    steps: [
      {
        do: "sort",
        say: "Try a bigger number. Do the words let it in?",
        ask: "Which sign is it?",
        bins: ["$\\ge$", "$\\le$"],
        cards: [
          { text: "at least 12 players", bin: 0, no: "15 players are fine, so 12 or more." },
          {
            text: "no more than 30 minutes",
            bin: 1,
            no: "35 minutes are too many, so 30 or less.",
          },
          { text: "a maximum of 6 bags", bin: 1, no: "7 bags are too many, so 6 or less." },
          { text: "no fewer than 8 hours", bin: 0, no: "9 hours are fine, so 8 or more." },
          { text: "up to 50 people", bin: 1, no: "60 people are too many, so 50 or less." },
        ],
        why: "Bigger is fine: $\\ge$. Bigger is too much: $\\le$.",
      },
      {
        do: "move",
        say: "**At least** includes the number itself, so the dot is filled.",
        ask: "A team needs at least 4 players. Show every number, $n$, that works.",
        scene: {
          kind: "ray",
          range: [0, 10],
          from: 8,
          to: 4,
          dir: "right",
          open: false,
          letter: "n",
        },
        no: "What is the smallest team that is allowed? Put the dot there.",
        why: "4 works, and so does every number above 4: $n \\ge 4$.",
      },
      {
        do: "choose",
        say: "Below, under and more than leave the number itself **out**.",
        text: "The water's temperature, $t$, has to stay below 90 degrees. Which inequality is true for the temperature $t$, in degrees?",
        options: ["$t \\le 90$", "$t < 90$", "$t > 90$"],
        right: 1,
        no: ["This lets 90 in. Is 90 below 90?", null, "This lets 95 in, and 95 is too hot."],
        why: "90 is not below 90. The sign without the extra line leaves 90 out.",
      },
    ],
  },
  {
    id: "m-inequalities-from-words-setup",
    title: "Total, sign, limit",
    steps: [
      {
        do: "build",
        say: "First the total, then the sign, then the limit.",
        text: "A fair costs 12 dollars to enter and 8 dollars for each ride, $r$. Lena has 60 dollars.",
        ask: "Build the inequality.",
        tiles: ["$12$", "$+$", "$8r$", "$\\le$", "$60$", "$\\ge$", "$12r$"],
        use: 5,
        also: [
          [2, 1, 0, 3, 4],
          [4, 5, 0, 1, 2],
          [4, 5, 2, 1, 0],
        ],
        at: { r: 5 },
        no: "Entry is paid once, each ride costs 8, and the total cannot pass 60.",
        why: "Lena cannot spend more than 60 dollars, so the total is 60 or less.",
      },
      {
        do: "work",
        say: "Two limits in a story make **two** inequalities.",
        text: "Ana works $x$ hours at 12 dollars an hour and $y$ hours at 16 dollars an hour. She can work at most 20 hours, and she wants to earn at least 270 dollars.",
        at: { x: 5, y: 14 },
        lines: [
          {
            say: "The hours",
            show: "$x + y \\le 20$",
            wrong: ["$x + y \\ge 20$", "$12x + 16y \\le 20$"],
            no: ["At most 20 hours means 20 or less.", "$12x + 16y$ is dollars. The 20 is hours."],
          },
          {
            say: "The dollars",
            show: "$12x + 16y \\ge 270$",
            wrong: ["$12x + 16y \\le 270$", "$x + y \\ge 270$"],
            no: [
              "At least 270 dollars means 270 or more.",
              "$x + y$ is hours. The 270 is dollars.",
            ],
          },
        ],
        why: "Hours with hours, dollars with dollars. Each limit gets its own sign.",
      },
      {
        do: "fill",
        say: "A smallest and a largest amount fit into one line.",
        text: "A cat of this breed weighs from 8 to 15 pounds, both included: $8$ [] $w \\le 15$",
        tiles: ["$<$", "$\\le$", "$\\ge$"],
        right: 1,
        no: [
          "This leaves out a cat of exactly 8 pounds.",
          null,
          "This says 8 is the larger one, so the cat weighs 8 pounds or less.",
        ],
        why: "$w$ stands between the two numbers, and both signs open toward the larger side.",
      },
      {
        do: "choose",
        say: "Integers in a row go up by 1. **Odd** integers in a row go up by 2.",
        text: "Three odd integers in a row start with $x$.",
        ask: "The sum of the first and the third is at most 40. Which inequality says that?",
        options: ["$x + (x + 2) \\le 40$", "$x + (x + 3) \\le 40$", "$x + (x + 4) \\le 40$"],
        right: 2,
        no: [
          "$x + 2$ is the second one. The third is 2 more.",
          "An odd number plus 3 is even.",
          null,
        ],
        why: "$x$, $x + 2$, $x + 4$, such as 7, 9, 11.",
      },
    ],
  },
  {
    id: "m-inequalities-from-words-whole",
    title: "The greatest or least whole number",
    steps: [
      {
        do: "work",
        say: "The fair again. Now Lena has 57 dollars. How many rides at most?",
        text: "$12 + 8r \\le 57$",
        at: { r: 5 },
        lines: [
          {
            say: "Take 12 from both sides",
            show: "$8r \\le 45$",
            wrong: ["$8r \\ge 45$"],
            no: ["Subtracting never turns the sign around."],
          },
          {
            say: "Divide by 8",
            show: "$r \\le 5.625$",
            wrong: ["$r \\ge 5.625$"],
            no: ["8 is positive, so the sign stays."],
          },
          {
            say: "Pick the whole number",
            show: "$r = 5$",
            wrong: ["$r = 6$"],
            no: ["Six rides and the entry cost 60 dollars. Lena has 57."],
          },
        ],
        why: "5 rides cost 52 dollars. A sixth ride would cost too much, so round **down**.",
      },
      {
        do: "choose",
        say: "For the **least** number, the total has to reach the limit.",
        text: "A box holds 12 jars. What is the least number of boxes for 100 jars?",
        options: ["$8$", "$9$", "$12$"],
        right: 1,
        no: [
          "8 boxes hold 96 jars. Four jars are left over.",
          null,
          "12 is how many jars one box holds.",
        ],
        why: "$12b \\ge 100$ gives $b \\ge 8.33$. The first whole number that works is 9.",
      },
      {
        do: "sort",
        say: "The story decides, not the decimal.",
        ask: "Round up or down?",
        bins: ["Down", "Up"],
        cards: [
          {
            text: "the most songs that fit: $s \\le 14.9$",
            bin: 0,
            no: "15 songs do not fit. 14 do.",
          },
          {
            text: "the fewest weeks: $w \\ge 11.2$",
            bin: 1,
            no: "11 weeks are too few. 12 are enough.",
          },
          {
            text: "the greatest number of rides: $r \\le 5.6$",
            bin: 0,
            no: "6 rides cost too much.",
          },
          {
            text: "the least number of buses: $b \\ge 3.1$",
            bin: 1,
            no: "3 buses leave people behind.",
          },
        ],
        why: "Greatest: round down. Least: round up. Then test your number in the story.",
      },
    ],
  },
];

export default parts;
