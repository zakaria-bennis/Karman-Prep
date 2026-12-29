import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-inequalities-from-words",
  spot: "A story with the words at least, at most, no more than, minimum or maximum, and the question asks for the inequality, or for the greatest or least number.",
  rules: [
    "At least, no fewer than, minimum: $\\ge$",
    "At most, no more than, maximum: $\\le$",
    "Greatest whole number: round down",
    "Least whole number: round up",
  ],
  figure: {
    kind: "numberLine",
    from: 0,
    to: 10,
    points: [
      { at: 5, label: "5 rides", tone: "green" },
      { at: 6, open: true, label: "6 is too many", tone: "red" },
    ],
    ray: { from: 5.625, dir: "left", tone: "blue" },
  },
  strategy: {
    name: "Total, sign, limit",
    steps: [
      "Name what the letter counts. Consecutive integers are $x$, $x + 1$, $x + 2$. Consecutive odd or even integers are $x$, $x + 2$, $x + 4$.",
      "Write the total: the part that comes once, plus the amount for each one times the letter.",
      "Turn the words into a sign, and put the limit on the other side.",
      "Asked for the greatest or least number? Solve, then pick the last whole number that still works.",
    ],
  },
  tries: [
    {
      text: "Mei wants to swim at least 3,000 yards this week. She has already swum 1,200 yards, and she will swim 450 yards each day for $d$ more days. Which inequality represents this situation?",
      choices: [
        "$1200 + 450d \\le 3000$",
        "$1200 + 450d \\ge 3000$",
        "$450 + 1200d \\ge 3000$",
        "$1200 - 450d \\ge 3000$",
      ],
      right: 1,
      why: "The total is the 1,200 yards already done plus 450 yards for each day. At least 3,000 means 3,000 or more, so the sign is $\\ge$. The choice with $\\le$ is the **Least and most** trap. In $450 + 1200d$, the yards done once and the yards for each day trade places.",
      twin: {
        text: "A phone can store at most 64 gigabytes. The apps on the phone use 18 gigabytes, and each video uses 2.5 gigabytes. Which inequality gives the possible numbers $v$ of videos the phone can store with the apps?",
        choices: [
          "$18 + 2.5v \\ge 64$",
          "$2.5 + 18v \\le 64$",
          "$2.5v - 18 \\le 64$",
          "$18 + 2.5v \\le 64$",
        ],
        right: 3,
        why: "The total is the 18 gigabytes for the apps plus 2.5 gigabytes for each video. At most 64 means 64 or less, so the sign is $\\le$. The choice with $\\ge$ is the **Least and most** trap. In $2.5 + 18v$, the gigabytes used once and the gigabytes for each video trade places.",
      },
    },
    {
      text: "Theo earns 14 dollars per hour babysitting and 20 dollars per hour tutoring. He can work no more than 15 hours this week, and he wants to earn at least 240 dollars. If $b$ is his hours babysitting and $t$ is his hours tutoring, which system represents this situation?",
      choices: [
        "$b + t \\le 15$ and $14b + 20t \\ge 240$",
        "$b + t \\ge 15$ and $14b + 20t \\le 240$",
        "$b + t \\le 240$ and $14b + 20t \\ge 15$",
        "$b + t \\le 15$ and $20b + 14t \\ge 240$",
      ],
      right: 0,
      why: "One inequality is about hours and one is about dollars. No more than 15 hours is $b + t \\le 15$. At least 240 dollars is $14b + 20t \\ge 240$. The system with $b + t \\ge 15$ is the **Least and most** trap. The system with $b + t \\le 240$ compares hours with dollars. In $20b + 14t$, each job gets the other job's pay.",
      twin: {
        text: "A club will buy hats for 9 dollars each and scarves for 12 dollars each. The club needs at least 40 items and can spend no more than 420 dollars. If $h$ is the number of hats and $s$ is the number of scarves, which system represents this situation?",
        choices: [
          "$h + s \\le 40$ and $9h + 12s \\ge 420$",
          "$h + s \\ge 40$ and $12h + 9s \\le 420$",
          "$h + s \\ge 40$ and $9h + 12s \\le 420$",
          "$h + s \\ge 420$ and $9h + 12s \\le 40$",
        ],
        right: 2,
        why: "One inequality is about items and one is about dollars. At least 40 items is $h + s \\ge 40$. No more than 420 dollars is $9h + 12s \\le 420$. The system with $h + s \\le 40$ is the **Least and most** trap. In $12h + 9s$, each item gets the other item's price. The system with $h + s \\ge 420$ compares items with dollars.",
      },
    },
    {
      text: "Priya has 75 dollars to spend at a plant shop. Each plant costs 8.50 dollars, and delivery costs 12 dollars for the whole order. What is the greatest number of plants Priya can have delivered?",
      choices: ["$3$", "$7$", "$8$", "$10$"],
      right: 1,
      why: "The total can be at most 75: $12 + 8.5p \\le 75$. Then $8.5p \\le 63$ and $p \\le 7.41$. The greatest whole number is 7. 8 is the **Rounded the wrong way** trap: 8 plants cost 80 dollars with delivery. 10 adds the 12 dollars to 75. 3 charges the delivery again for every plant.",
      twin: {
        text: "A band needs at least 500 dollars for a trip and has 140 dollars. The band earns 14 dollars for each shirt it sells. What is the least number of shirts the band must sell?",
        choices: ["$25$", "$36$", "$26$", "$46$"],
        right: 2,
        why: "The total has to be 500 or more: $140 + 14s \\ge 500$. Then $14s \\ge 360$ and $s \\ge 25.71$. The least whole number is 26. 25 is the **Rounded the wrong way** trap: 25 shirts bring the total to only 490 dollars. 36 forgets the 140 dollars the band has. 46 adds 140 to 500.",
      },
    },
  ],
  traps: [
    {
      name: "Least and most",
      text: "At least 18 sounds small, but the number can be 18 or more: $\\ge$. At most 18 means 18 or less: $\\le$. Test a number: does 20 fit the words?",
    },
    {
      name: "Rounded the wrong way",
      text: "For $r \\le 5.6$, the greatest whole number is 5, not 6. For $b \\ge 8.3$, the least is 9, not 8. Test your number in the story.",
    },
    {
      name: "Once or each",
      text: "A fee, a driver or money already saved counts once. Only the amount for each one multiplies the letter.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Shade it, then count",
    steps: [
      "Type the inequality with $x$ for the letter. Typing <= makes $\\le$.",
      "The shading stops at the limit. Click the edge or zoom in to read its $x$ value.",
      "For the greatest or least number, pick the whole number just inside the shading.",
    ],
    type: ["12+8x<=57"],
    note: "The shading ends at $x = 5.625$, so the greatest whole number is 5. When the choices are inequalities, there is nothing to graph: match the words to the sign.",
  },
  quiz: [
    {
      text: "A bus can carry no more than 52 passengers. There are 17 passengers on the bus. Which inequality gives the possible numbers $p$ of passengers who can still get on?",
      choices: ["$17 + p \\ge 52$", "$17 + p < 52$", "$17 + p \\le 52$", "$p - 17 \\le 52$"],
      right: 2,
      why: "The passengers on the bus and the ones getting on make the total, $17 + p$. No more than 52 means 52 or less, so the sign is $\\le$. The sign $<$ would leave out a full bus, and 52 passengers are allowed. The sign $\\ge$ is the **Least and most** trap. Subtracting 17 takes the seated passengers away from the new ones.",
      subject: "math",
    },
    {
      text: "A baker has 9,000 grams of flour. A loaf of bread uses 500 grams, and a roll uses 60 grams. The baker must make at least 30 items. If $b$ is the number of loaves and $r$ is the number of rolls, which system represents this situation?",
      choices: [
        "$b + r \\le 30$ and $500b + 60r \\ge 9000$",
        "$b + r \\ge 30$ and $60b + 500r \\le 9000$",
        "$b + r \\ge 9000$ and $500b + 60r \\le 30$",
        "$b + r \\ge 30$ and $500b + 60r \\le 9000$",
      ],
      right: 3,
      why: "At least 30 items is $b + r \\ge 30$. The story has no phrase like at most for the flour, but the baker cannot use more than there is, so $500b + 60r \\le 9000$. The system with $b + r \\le 30$ turns both signs around, the **Least and most** trap. In $60b + 500r$, each item gets the other item's flour. The system with $b + r \\ge 9000$ compares items with grams.",
      subject: "math",
    },
    {
      text: "A delivery van can carry at most 1,500 pounds. The driver weighs 170 pounds, and each box weighs 40 pounds. What is the greatest number of boxes the van can carry with the driver on board?",
      choices: ["$33$", "$34$", "$37$", "$41$"],
      right: 0,
      why: "At most means $\\le$: $170 + 40b \\le 1500$. Subtract 170 to get $40b \\le 1330$, so $b \\le 33.25$. Boxes come whole, so the greatest is 33. The tempting 34 is the **Rounded the wrong way** trap: $170 + 1360 = 1530$ is over the limit. 37 forgets the driver: $1500 \\div 40 = 37.5$. 41 adds the driver's weight to 1,500 instead of subtracting it.",
      subject: "math",
    },
    {
      text: "Noor has 85 dollars and saves 22 dollars each week. A bike costs 340 dollars. What is the least number of weeks Noor must save to have enough money for the bike?",
      choices: ["$11$", "$12$", "$16$", "$20$"],
      right: 1,
      why: "The savings have to reach 340 or more: $85 + 22w \\ge 340$. Then $22w \\ge 255$ and $w \\ge 11.59$, so the least whole number is 12. 11 is the **Rounded the wrong way** trap: after 11 weeks Noor has 327 dollars. 16 forgets the 85 dollars. 20 adds 85 to 340 instead of subtracting it.",
      subject: "math",
    },
    {
      text: "A teacher will buy exactly 30 museum tickets. Adult tickets cost 12 dollars each and child tickets cost 7 dollars each. The teacher can spend at most 308 dollars. What is the greatest number of adult tickets the teacher can buy?",
      choices: ["$16$", "$19$", "$20$", "$25$"],
      right: 1,
      why: "With $a$ adult tickets there are $30 - a$ child tickets, so $12a + 7(30 - a) \\le 308$. That is $5a + 210 \\le 308$, so $5a \\le 98$ and $a \\le 19.6$. The greatest whole number is 19. 20 is the **Rounded the wrong way** trap: 20 adult and 10 child tickets cost 310 dollars. 25 spends all the money on adult tickets. 16 divides 308 by $12 + 7$.",
      subject: "math",
    },
  ],
};

export default lesson;
