import type { Part } from "../steps";

const table = {
  kind: "data" as const,
  chart: "table" as const,
  head: ["", "Sport", "No sport", "Total"],
  rows: [
    ["Grade 9", "30", "50", "80"],
    ["Grade 10", "42", "78", "120"],
    ["Total", "72", "128", "200"],
  ],
};

const parts: Part[] = [
  {
    id: "m-probability-of",
    title: "Out of whom?",
    steps: [
      {
        do: "choose",
        say: "A probability is the ones you **want** over the ones you **choose from**.",
        ask: "One of all the students is chosen. What is the chance they play a sport?",
        figure: table,
        options: ["$\\frac{72}{200}$", "$\\frac{72}{128}$", "$\\frac{42}{200}$"],
        right: 0,
        no: [
          null,
          "128 do not play. You choose from everyone, 200.",
          "42 are only the ones in grade 10. All who play: 72.",
        ],
        why: "72 play, out of all 200.",
      },
      {
        do: "tap",
        say: "Words such as **given that**, **of those** and **if** make the group smaller.",
        ask: "Tap the words that say whom you choose from.",
        text: "One student / {who plays a sport} / is chosen at random. / What is the chance / the student is in grade 10?",
        no: "Which words tell you that not everyone can be chosen?",
        why: "Only the 72 who play a sport can be chosen. 200 is out.",
      },
    ],
  },
  {
    id: "m-probability-shrink",
    title: "Shrink the total",
    steps: [
      {
        do: "choose",
        say: "First the bottom: the group you choose from.",
        text: "A student who plays a sport is chosen. What is the chance they are in grade 10?",
        figure: table,
        options: ["$\\frac{42}{200}$", "$\\frac{42}{120}$", "$\\frac{42}{72}$"],
        right: 2,
        no: [
          "200 is everyone. This one is chosen from those who play a sport.",
          "120 is grade 10. That answers another question: of grade 10, who plays?",
          null,
        ],
        why: "42 of the 72 who play are in grade 10. That is $\\frac{7}{12}$.",
      },
      {
        do: "work",
        say: "No table? Find the group's total yourself.",
        text: "28 of the 70 adults under 30 prefer tea, and 54 of the 90 who are older. One who prefers tea is chosen. What is the chance they are under 30?",
        lines: [
          {
            say: "All who prefer tea",
            show: "$28 + 54 = 82$",
            wrong: ["$70 + 90 = 160$"],
            no: ["That is everyone asked. This one is chosen from those who prefer tea."],
          },
          {
            say: "Those under 30, over all of them",
            show: "$\\frac{28}{82} = \\frac{14}{41}$",
            wrong: ["$\\frac{28}{70} = \\frac{2}{5}$"],
            no: ["70 is everyone under 30, tea or not."],
          },
        ],
        why: "Out of the 82 who prefer tea, 28 are under 30.",
      },
    ],
  },
];

export default parts;
