import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-triangles-match",
    title: "Same angles, same shape",
    steps: [
      {
        do: "choose",
        say: "The same angles make the **same shape**, only bigger or smaller.",
        ask: "Each side of this triangle doubled. What happened to its angles?",
        figure: {
          kind: "triangle",
          angles: [50, 60, 70],
          angleLabels: ["50°", "60°", "70°"],
          similar: 2,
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
      {
        do: "choose",
        say: "**Two** pairs of equal angles are enough. The third pair then matches too.",
        text: "One triangle has angles of $50^\\circ$ and $60^\\circ$. Another has angles of $50^\\circ$ and $70^\\circ$.",
        ask: "Are the two triangles similar?",
        options: ["Yes", "No", "Not enough is known"],
        right: 0,
        no: [
          null,
          "Find the third angle of each triangle before you compare.",
          "Two angles give you the third, because all three add to 180.",
        ],
        why: "The missing angles are 70 and 60. Both triangles have angles of 50, 60 and 70.",
      },
      {
        do: "fill",
        say: "The order of the **letters** tells you which corners match.",
        ask: "$PQR$ is similar to $XYZ$. The sides of $XYZ$ are 3 times as long. Angle $Q$ is $48^\\circ$.",
        text: "Angle $Y$ is []",
        tiles: ["$16^\\circ$", "$48^\\circ$", "$144^\\circ$"],
        right: 1,
        no: [
          "Only the sides change. Angles stay the same.",
          null,
          "Only the sides become 3 times as long. Angles stay the same.",
        ],
        why: "$Q$ and $Y$ are both the second letter, so those angles match, and matching angles are equal.",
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
        text: "In triangle $ABC$, point $D$ is on $AB$ and point $E$ is on $AC$. $DE$ is parallel to $BC$, $AD = 4$, $DB = 8$ and $DE = 5$. What is $BC$?",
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
      {
        do: "work",
        say: "Two lines that cross between **parallel** sides also make similar triangles.",
        text: "$AB$ is parallel to $DE$. $AE$ and $BD$ cross at $C$. $AC = 4$, $CE = 7$ and $AB = 8$. What is $DE$?",
        lines: [
          {
            say: "Which corner matches $A$?",
            show: "$E$",
            wrong: ["$D$"],
            no: [
              "$A$ and $E$ are the two ends of one line between parallel sides, so those angles are equal.",
            ],
          },
          {
            say: "How much bigger is triangle $EDC$?",
            show: "$\\frac{7}{4} = 1.75$",
            wrong: ["$7 - 4 = 3$"],
            no: ["Similar sides multiply. They do not grow by the same amount."],
          },
          {
            say: "Do the same to $AB$",
            show: "$1.75 \\cdot 8 = 14$",
            wrong: ["$8 + 3 = 11$"],
            no: ["That adds 3. Multiply by 1.75."],
          },
        ],
        why: "$AC$ matches $EC$, and $AB$ matches $ED$. Both grow by the same factor.",
      },
    ],
  },
  {
    id: "m-triangles-prove",
    title: "What proves similar or congruent",
    steps: [
      {
        do: "sort",
        say: "**Similar** means the same shape.",
        ask: "Is this enough to prove that two triangles are similar?",
        bins: ["Enough", "Not enough"],
        cards: [
          {
            text: "two pairs of equal angles",
            bin: 0,
            no: "The third angles then match too, because all three add to 180.",
          },
          {
            text: "one pair of equal angles",
            bin: 1,
            no: "The other two angles can still be different.",
          },
          {
            text: "all three pairs of sides in the same ratio",
            bin: 0,
            no: "Three sides fix the shape of a triangle.",
          },
          {
            text: "two pairs of sides in the same ratio",
            bin: 1,
            no: "The angle between those two sides can still open or close.",
          },
          {
            text: "two pairs of sides in the same ratio, and equal angles between them",
            bin: 0,
            no: "The angle between the two sides holds them in place.",
          },
        ],
        why: "Two angles, three ratios, or two ratios with the equal angle between them.",
      },
      {
        do: "sort",
        say: "**Congruent** means the same shape and the same size.",
        ask: "Is this enough to prove that two triangles are congruent?",
        bins: ["Enough", "Not enough"],
        cards: [
          {
            text: "three pairs of equal sides",
            bin: 0,
            no: "Three sides can make only one triangle.",
          },
          {
            text: "three pairs of equal angles",
            bin: 1,
            no: "The same angles come in every size. That proves only similar.",
          },
          {
            text: "two pairs of equal sides, and equal angles between them",
            bin: 0,
            no: "The angle between the two sides fixes the third side.",
          },
          {
            text: "two pairs of equal angles and one pair of equal matching sides",
            bin: 0,
            no: "The angles fix the shape, and the side fixes the size.",
          },
        ],
        why: "The same angles alone prove only similar. For congruent, at least one pair of sides has to be equal.",
      },
      {
        do: "choose",
        say: "With two sides and an angle, the angle has to be **between** the two sides.",
        text: "$AB = DE = 7$, and angles $A$ and $D$ are both $40^\\circ$.",
        ask: "Which fact proves that $ABC$ and $DEF$ are congruent?",
        options: ["$BC = EF$", "$AC = DF$", "Angles $B$ and $C$ are equal"],
        right: 1,
        no: [
          "Angle $A$ is not between $AB$ and $BC$, so two different triangles can fit.",
          null,
          "That is about triangle $ABC$ only. It says nothing about $DEF$.",
        ],
        why: "Angle $A$ is between $AB$ and $AC$, and angle $D$ is between $DE$ and $DF$.",
      },
      {
        do: "fill",
        say: "In congruent triangles, matching sides and matching angles are **equal**.",
        ask: "$ABC$ and $DEF$ are congruent. Angle $A$ is $35^\\circ$ and angle $B$ is $90^\\circ$.",
        text: "Angle $F$ is []",
        tiles: ["$35^\\circ$", "$55^\\circ$", "$90^\\circ$"],
        right: 1,
        no: [
          "That is angle $D$, which matches $A$.",
          null,
          "That is angle $E$, which matches $B$.",
        ],
        why: "$F$ matches $C$, and angle $C$ is $180 - 90 - 35 = 55$.",
      },
    ],
  },
];

export default parts;
