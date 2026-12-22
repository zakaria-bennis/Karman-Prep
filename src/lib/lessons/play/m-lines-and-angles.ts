import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-lines-and-angles-two",
    title: "There are only two sizes of angle here",
    steps: [
      {
        do: "choose",
        say: "A line across two **parallel** lines makes only two sizes: small and big.",
        ask: "Angle 2 is $65^\\circ$. How big is angle 6?",
        figure: { kind: "angles", tilt: 65, labels: { 2: "65°", 6: "?" }, highlight: [2, 6] },
        options: ["$65^\\circ$", "$115^\\circ$", "$25^\\circ$"],
        right: 0,
        no: [null, "Both are the small kind, so they are the same.", "Nothing here adds to 90."],
        why: "Two small ones are always equal. So are two big ones.",
      },
      {
        do: "choose",
        say: "A small one and a big one add to **$180^\\circ$**.",
        ask: "Angle 6 is $65^\\circ$. How big is angle 3?",
        figure: { kind: "angles", tilt: 65, labels: { 6: "65°", 3: "?" }, highlight: [3, 6] },
        options: ["$65^\\circ$", "$115^\\circ$", "$125^\\circ$"],
        right: 1,
        no: [
          "One is small and one is big, so they are not equal.",
          null,
          "Together they make 180.",
        ],
        why: "$180 - 65 = 115$.",
      },
    ],
  },
  {
    id: "m-lines-and-angles-solve",
    title: "Acute or obtuse",
    steps: [
      {
        do: "work",
        say: "**Same kind?** Set them equal.",
        text: "Angle 2 is $(2x + 15)^\\circ$ and angle 6 is $(3x - 10)^\\circ$. How big is angle 6?",
        figure: { kind: "angles", tilt: 65, highlight: [2, 6] },
        at: { x: 25 },
        lines: [
          {
            say: "Both are small",
            show: "$2x + 15 = 3x - 10$",
            wrong: ["$2x + 15 + 3x - 10 = 180$"],
            no: ["Adding to 180 is for one small and one big. These are the same kind."],
          },
          {
            say: "Solve",
            show: "$x = 25$",
            wrong: ["$x = 5$"],
            no: ["$15 + 10$ is 25."],
          },
          {
            say: "The angle itself",
            show: "$3x - 10 = 65$",
            wrong: ["$3x - 10 = 25$"],
            no: ["25 is $x$. Put it back in to get the angle."],
          },
        ],
        why: "$65^\\circ$. The 25 is always waiting among the choices.",
      },
      {
        do: "work",
        say: "**One of each?** They add to 180.",
        text: "Angle 3 is $(5x - 30)^\\circ$ and angle 6 is $(3x + 10)^\\circ$. How big is angle 3?",
        figure: { kind: "angles", tilt: 85, highlight: [3, 6] },
        at: { x: 25 },
        lines: [
          {
            say: "One big, one small",
            show: "$5x - 30 + 3x + 10 = 180$",
            wrong: ["$5x - 30 = 3x + 10$"],
            no: ["A big one never equals a small one, unless both are 90."],
          },
          { say: "Collect", show: "$8x - 20 = 180$" },
          {
            say: "Solve",
            show: "$x = 25$",
            wrong: ["$x = 20$"],
            no: ["Add the 20 first: $8x = 200$."],
          },
          {
            say: "Angle 3",
            show: "$5x - 30 = 95$",
            wrong: ["$5x - 30 = 85$"],
            no: ["$5 \\cdot 25$ is 125. Take 30 away."],
          },
        ],
        why: "$95^\\circ$, and the small one is $85^\\circ$. Together 180.",
      },
    ],
  },
];

export default parts;
