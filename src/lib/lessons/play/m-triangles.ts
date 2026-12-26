import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-triangles-angles",
    title: "The three angles add to 180",
    steps: [
      {
        do: "fill",
        say: "Know two angles, and you know the third.",
        text: "$50^\\circ + 60^\\circ +$ [] $= 180^\\circ$",
        at: {},
        tiles: ["$60^\\circ$", "$70^\\circ$", "$110^\\circ$"],
        right: 1,
        no: ["$50 + 60 + 60$ is only 170.", null, "110 is the first two together."],
        why: "$180 - 110 = 70$.",
      },
      {
        do: "choose",
        say: "The same angles make the **same shape**, only bigger or smaller.",
        ask: "Each side of this one doubled. What happened to its angles?",
        figure: {
          kind: "triangle",
          angles: [50, 60, 70],
          angleLabels: ["50°", "60°", "70°"],
          similar: 0.5,
        },
        options: ["They doubled", "They stayed the same", "They halved"],
        right: 1,
        no: [
          "Then they would add to 360. They always add to 180.",
          null,
          "Then they would add to 90. They always add to 180.",
        ],
        why: "The sides grow, the angles do not. That is what similar means.",
      },
    ],
  },
  {
    id: "m-triangles-scale",
    title: "Match, then scale",
    steps: [
      {
        do: "work",
        say: "Match the sides by their **letters**, in order.",
        text: "$ABC$ is similar to $DEF$. $AB = 8$, $BC = 12$ and $DE = 6$. What is $EF$?",
        lines: [
          {
            say: "Which side matches $EF$?",
            show: "$BC$",
            wrong: ["$AB$", "$AC$"],
            no: [
              "$E$ and $F$ are the last two letters. So are $B$ and $C$.",
              "$E$ and $F$ are the last two letters. So are $B$ and $C$.",
            ],
          },
          {
            say: "How much smaller is it?",
            show: "$\\frac{6}{8} = 0.75$",
            wrong: ["$8 - 6 = 2$"],
            no: ["Similar sides multiply. They do not lose the same amount."],
          },
          {
            say: "Do the same to $BC$",
            show: "$0.75 \\cdot 12 = 9$",
            wrong: ["$12 - 2 = 10$"],
            no: ["That takes away 2. Multiply by 0.75."],
          },
        ],
        why: "8 became 6, so 12 becomes 9.",
      },
      {
        do: "work",
        say: "A triangle inside a triangle: use the **whole** side.",
        text: "$DE$ is parallel to $BC$. $AD = 4$, $DB = 8$ and $DE = 5$. What is $BC$?",
        lines: [
          {
            say: "The big triangle's side",
            show: "$AB = 4 + 8 = 12$",
            wrong: ["$AB = 8$"],
            no: ["8 is only the piece from $D$ to $B$."],
          },
          {
            say: "How much bigger is it?",
            show: "$\\frac{12}{4} = 3$",
            wrong: ["$\\frac{8}{4} = 2$"],
            no: ["Compare whole side with whole side: 12 and 4."],
          },
          {
            say: "Do the same to $DE$",
            show: "$3 \\cdot 5 = 15$",
            wrong: ["$5 + 8 = 13$"],
            no: ["Multiply by 3. Do not add."],
          },
        ],
        why: "Three times as big, so $BC$ is 15.",
      },
    ],
  },
];

export default parts;
