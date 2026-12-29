import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-systems-in-context",
  spot: "A story with two unknown amounts and two facts, such as a total count and a total cost.",
  rules: [
    "Count: $x + y = \\text{total}$",
    "Value: $ax + by = \\text{total value}$",
    "3 times as many $x$ as $y$: $x = 3y$",
  ],
  figure: {
    kind: "plane",
    x: [0, 100],
    y: [0, 100],
    xLabel: "tacos",
    yLabel: "bowls",
    draw: [
      { line: [-1, 80], label: "x + y = 80", tone: "blue" },
      { line: [-2 / 3, 190 / 3], label: "6x + 9y = 570", tone: "warm" },
      { point: [50, 30], label: "(50, 30)", tone: "green" },
    ],
  },
  strategy: {
    name: "Two facts, two equations",
    steps: [
      "Name each unknown with a letter, and write down what it stands for.",
      "Turn each fact into an equation: one for the count, one for the value.",
      "A mixture? One equation for the total amount, and one for the percent of each amount.",
      "Solve by substitution or elimination, then answer for the group asked about.",
    ],
  },
  tries: [
    {
      text: "A theater sold 120 tickets. Child tickets cost 5 dollars and adult tickets cost 8 dollars. The theater took in 840 dollars. How many child tickets did it sell?",
      choices: ["$80$", "$40$", "$105$", "$168$"],
      right: 1,
      why: "Let $x$ be child tickets and $y$ adult tickets: $x + y = 120$ and $5x + 8y = 840$. Subtract 5 times the first: $3y = 240$, so $y = 80$ and $x = 40$. 80 is the **Mixed-up letters** trap: it is the adult tickets.",
      twin: {
        text: "A store sold 50 shirts. Plain shirts cost 10 dollars and printed shirts cost 15 dollars. The store took in 620 dollars. How many plain shirts did it sell?",
        choices: ["$24$", "$62$", "$25$", "$26$"],
        right: 3,
        why: "Let $x$ be plain shirts and $y$ printed shirts: $x + y = 50$ and $10x + 15y = 620$. Subtract 10 times the first: $5y = 120$, so $y = 24$ and $x = 26$. 24 is the **Mixed-up letters** trap: it is the printed shirts.",
      },
    },
    {
      text: "A parking lot holds only cars and motorcycles. There are 62 vehicles in the lot, and together they have 220 wheels. Each car has 4 wheels and each motorcycle has 2. If $c$ is the number of cars and $m$ is the number of motorcycles, which system represents this situation?",
      choices: [
        "$c + m = 62$ and $2c + 4m = 220$",
        "$c + m = 220$ and $4c + 2m = 62$",
        "$c + m = 62$ and $4c + 2m = 220$",
        "$c + m = 62$ and $6(c + m) = 220$",
      ],
      right: 2,
      why: "One equation counts vehicles: $c + m = 62$. One counts wheels: $4c + 2m = 220$, because each car brings 4 and each motorcycle brings 2. $2c + 4m$ is the **Mixed-up letters** trap. $c + m = 220$ puts the wheels with the vehicles, the **Count and value mixed** trap. $6(c + m)$ gives every vehicle 6 wheels.",
      twin: {
        text: "A school bought rulers for 2 dollars each and calculators for 15 dollars each. The school bought 36 items for a total of 189 dollars. If $r$ is the number of rulers and $k$ is the number of calculators, which system represents this situation?",
        choices: [
          "$r + k = 36$ and $2r + 15k = 189$",
          "$r + k = 36$ and $15r + 2k = 189$",
          "$r + k = 189$ and $2r + 15k = 36$",
          "$r + k = 36$ and $17(r + k) = 189$",
        ],
        right: 0,
        why: "One equation counts items: $r + k = 36$. One counts dollars: $2r + 15k = 189$, each price times its own item. $15r + 2k$ is the **Mixed-up letters** trap. $r + k = 189$ puts the dollars with the items, the **Count and value mixed** trap. $17(r + k)$ charges both prices for every item.",
      },
    },
    {
      text: "A chemist mixes $x$ liters of a 10% salt solution and $y$ liters of a 30% salt solution. The result is 40 liters of a 25% salt solution. Which system represents this situation?",
      choices: [
        "$x + y = 40$ and $0.10x + 0.30y = 0.25$",
        "$x + y = 40$ and $0.10x + 0.30y = 0.25(40)$",
        "$x + y = 0.25(40)$ and $0.10x + 0.30y = 40$",
        "$x + y = 40$ and $0.30x + 0.10y = 0.25(40)$",
      ],
      right: 1,
      why: "One equation counts all the liters: $x + y = 40$. One counts only the salt: 10% of $x$, 30% of $y$, and 25% of all 40 liters. An equation that ends in 0.25 leaves out the 40 liters. $x + y = 0.25(40)$ puts the salt with the liters, the **Count and value mixed** trap. $0.30x + 0.10y$ is the **Mixed-up letters** trap.",
      twin: {
        text: "A farmer mixes $x$ pounds of a feed that is 15% corn and $y$ pounds of a feed that is 40% corn. The result is 50 pounds of a feed that is 30% corn. Which system represents this situation?",
        choices: [
          "$x + y = 50$ and $0.40x + 0.15y = 0.30(50)$",
          "$x + y = 0.30(50)$ and $0.15x + 0.40y = 50$",
          "$x + y = 50$ and $0.15x + 0.40y = 0.30(50)$",
          "$x + y = 50$ and $0.15x + 0.40y = 0.30$",
        ],
        right: 2,
        why: "One equation counts all the pounds: $x + y = 50$. One counts only the corn: 15% of $x$, 40% of $y$, and 30% of all 50 pounds. An equation that ends in 0.30 leaves out the 50 pounds. $x + y = 0.30(50)$ puts the corn with the pounds, the **Count and value mixed** trap. $0.40x + 0.15y$ is the **Mixed-up letters** trap.",
      },
    },
  ],
  traps: [
    {
      name: "Mixed-up letters",
      text: "Write down what each letter means before you start. Solving for $y$ and answering with $x$ gives the size of the other group, and that number is often a choice.",
    },
    {
      name: "Count and value mixed",
      text: "Prices and point values go only in the value equation. The count equation adds the items: $x + y = 80$, never $6x + 9y = 80$.",
    },
    {
      name: "Times on wrong side",
      text: "There are 3 times as many adults as children: $a = 3c$, not $c = 3a$. Test with 10 children. There should be 30 adults.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Zoom out to cross",
    steps: [
      "Type both equations as given, using $x$ and $y$ for the two groups.",
      "Zoom out: word-problem crossings are often far off the starting screen.",
      "Click the crossing and read the letter the question asks about.",
    ],
    type: ["x+y=80", "6x+9y=570"],
    note: "The crossing is $(50, 30)$, so 50 tacos. When the question only asks which system fits the story, there is nothing to graph: match each number to its own item.",
  },
  quiz: [
    {
      text: "A shelter has 52 cats and dogs. There are 3 times as many cats as dogs. If $c$ is the number of cats and $d$ is the number of dogs, which system represents this situation?",
      choices: [
        "$c + d = 52$ and $d = 3c$",
        "$c + d = 52$ and $c = d + 3$",
        "$c + d = 52$ and $c = 3d$",
        "$3c + d = 52$ and $c = d$",
      ],
      right: 2,
      why: "The count is $c + d = 52$. Three times as many cats as dogs means the number of dogs times 3 is the number of cats: $c = 3d$. That gives 13 dogs and 39 cats. $d = 3c$ is the **Times on wrong side** trap: it gives 3 times as many dogs. $c = d + 3$ means 3 more cats, not 3 times as many. $c = d$ makes the two groups equal.",
      subject: "math",
    },
    {
      text: "A gym has 45 members on two plans. Basic costs 20 dollars a month and Plus costs 35 dollars a month. Together the members pay 1,200 dollars a month. If $b$ is the number of Basic members and $p$ the number of Plus members, which system models this?",
      choices: [
        "$b + p = 45$ and $35b + 20p = 1200$",
        "$b + p = 1200$ and $20b + 35p = 45$",
        "$b + p = 45$ and $55(b + p) = 1200$",
        "$b + p = 45$ and $20b + 35p = 1200$",
      ],
      right: 3,
      why: "Write one equation per fact. The count fact is $b + p = 45$. The value fact multiplies each price by its own group: $20b + 35p = 1200$. The tempting $35b + 20p$ gives each group the other plan's price, the mixed-up letters trap. Putting 1,200 in the count equation is the count and value mixed trap. $55(b + p)$ charges every member both prices.",
      subject: "math",
    },
    {
      text: "A team made 30 shots worth 70 points, some worth 2 points and some worth 3 points. Lena lets $x$ count the 2-point shots and $y$ the 3-point shots. She writes $x + y = 30$ and $2x + 3y = 70$, finds $x = 20$ and $y = 10$, and says the team made 20 three-point shots. Why is she wrong?",
      choices: [
        "Her points equation should be $3x + 2y = 70$.",
        "In her equations, $x$ counts 2-point shots, so the answer is $y = 10$.",
        "The count equation should be $2x + 3y = 30$.",
        "The system has no solution, so no count works.",
      ],
      right: 1,
      why: "Check what each letter stands for: $x$ counts 2-point shots and $y$ counts 3-point shots. She solved correctly but answered with the wrong group, the mixed-up letters trap. Her points equation is fine for her letters. Putting point values in the count equation is the count and value mixed trap. The lines do cross, at $(20, 10)$.",
      subject: "math",
    },
    {
      text: "A florist sold 30 flowers for 96 dollars in all. Roses cost 4 dollars each and tulips cost 2.50 dollars each. How many roses did the florist sell?",
      choices: ["$14$", "$15$", "$16$", "$24$"],
      right: 0,
      why: "Let $r$ be roses and $t$ tulips: $r + t = 30$ and $4r + 2.5t = 96$. Subtract 2.5 times the first: $1.5r = 96 - 75 = 21$, so $r = 14$ and $t = 16$. The tempting 16 is the number of tulips, the mixed-up letters trap. 24 divides 96 by 4, as if every flower were a rose. 15 splits the 30 flowers evenly, but that would bring in 97.50 dollars.",
      subject: "math",
    },
    {
      text: "At a bake sale, muffins sold for 3 dollars each and pies for 12 dollars each. In all, 64 items were sold for 300 dollars. How many more muffins than pies were sold?",
      choices: ["$12$", "$40$", "$52$", "$64$"],
      right: 1,
      why: "Let $m$ be muffins and $p$ pies: $m + p = 64$ and $3m + 12p = 300$. Triple the count equation and subtract it: $9p = 300 - 192 = 108$, so $p = 12$ and $m = 52$. The question asks how many more muffins, so $52 - 12 = 40$. The tempting 52 is the number of muffins, not the difference. 12 is the number of pies. 64 is the total count from the problem.",
      subject: "math",
    },
  ],
};

export default lesson;
