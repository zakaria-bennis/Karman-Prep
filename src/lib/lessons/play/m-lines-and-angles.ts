import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-lines-and-angles-two",
    title: "There are only two sizes of angle here",
    steps: [
      {
        do: "choose",
        say: "A **transversal** crosses two parallel lines and makes only two sizes of angle: small and big.",
        ask: "One angle is $65^\\circ$. How big is the angle with the question mark?",
        figure: { kind: "angles", tilt: 65, labels: { 2: "65°", 6: "?" }, highlight: [2, 6] },
        options: ["$65^\\circ$", "$115^\\circ$", "$25^\\circ$"],
        right: 0,
        no: [null, "Both are the small kind, so they are the same.", "Nothing here adds to 90."],
        why: "Two small angles are always equal. So are two big ones. Small is called **acute**, and big is called **obtuse**.",
      },
      {
        do: "choose",
        say: "A small one and a big one add to **$180^\\circ$**.",
        ask: "One angle is $65^\\circ$. How big is the angle with the question mark?",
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
      {
        do: "choose",
        say: "Where two lines cross, angles **across from each other** are always equal.",
        ask: "One angle is $115^\\circ$. How big is the angle with the question mark?",
        figure: { kind: "angles", tilt: 65, labels: { 1: "115°", 3: "?" }, highlight: [1, 3] },
        options: ["$65^\\circ$", "$90^\\circ$", "$115^\\circ$"],
        right: 2,
        no: [
          "That is the angle next to the $115^\\circ$ angle. Side by side, the two add to 180.",
          "Only lines that cross in a square corner make 90.",
          null,
        ],
        why: "These are called vertical angles. They are equal even when no lines are parallel.",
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
  {
    id: "m-lines-and-angles-shapes",
    title: "Angles inside a shape",
    steps: [
      {
        do: "fill",
        say: "The three angles of a triangle add to $180^\\circ$.",
        ask: "Two angles are $50^\\circ$ and $60^\\circ$. How big is the third angle?",
        text: "$50^\\circ + 60^\\circ +$ [] $= 180^\\circ$",
        at: {},
        tiles: ["$60^\\circ$", "$70^\\circ$", "$110^\\circ$"],
        right: 1,
        no: ["$50 + 60 + 60$ is only 170.", null, "110 is the first two together."],
        why: "$180 - 110 = 70$. Any two angles of a triangle add to less than $180^\\circ$, because the third angle needs some of the $180^\\circ$ too.",
      },
      {
        do: "work",
        say: "**Equal sides** are across from **equal angles**.",
        text: "$AB = AC$ and angle $A$ is $40^\\circ$. How big is angle $B$?",
        figure: {
          kind: "triangle",
          angles: [40, 70, 70],
          sides: ["", "8", "8"],
          angleLabels: ["40°", "?", ""],
        },
        lines: [
          {
            say: "Angles $B$ and $C$ together",
            show: "$180 - 40 = 140$",
            wrong: ["$180 - 80 = 100$"],
            no: ["Angle $A$ is between the equal sides, so only one angle is 40."],
          },
          {
            say: "Angles $B$ and $C$ are equal",
            show: "$140 \\div 2 = 70$",
            wrong: ["$140 - 40 = 100$"],
            no: ["The 40 is already taken away. Split the 140 in half."],
          },
        ],
        why: "$40 + 70 + 70 = 180$.",
      },
      {
        do: "choose",
        say: "Extend one side past a corner, and you get an **outside angle**.",
        text: "A triangle has angles of $50^\\circ$ and $60^\\circ$.",
        ask: "How big is the outside angle at the third corner?",
        options: ["$70^\\circ$", "$110^\\circ$", "$130^\\circ$"],
        right: 1,
        no: [
          "That is the inside angle. Together with the outside angle it makes 180.",
          null,
          "That is the outside angle next to the $50^\\circ$ angle.",
        ],
        why: "$180 - 70 = 110$. The shortcut: add the two far inside angles, $50 + 60 = 110$.",
      },
      {
        do: "work",
        say: "More sides? Cut the shape into **triangles** from one corner.",
        text: "A shape has 6 equal sides and 6 equal angles. How big is each angle?",
        lines: [
          {
            say: "Count the triangles",
            show: "$6 - 2 = 4$",
            wrong: ["$6 - 1 = 5$"],
            no: ["The number of triangles is always 2 less than the number of sides."],
          },
          {
            say: "All the angles together",
            show: "$4 \\cdot 180 = 720$",
            wrong: ["$4 \\cdot 360 = 1440$"],
            no: ["The angles of a triangle add to 180, not 360."],
          },
          {
            say: "One of the 6 angles",
            show: "$720 \\div 6 = 120$",
            wrong: ["$720 \\div 4 = 180$"],
            no: ["There are 4 triangles, but the shape has 6 angles."],
          },
        ],
        why: "The angles of a shape with $n$ sides add to $(n - 2) \\cdot 180$.",
      },
    ],
  },
  {
    id: "m-lines-and-angles-sides",
    title: "Which sides make a triangle",
    steps: [
      {
        do: "move",
        say: "Any side of a triangle is **shorter than the other two together**.",
        ask: "Two sides are 5 and 8. Drag the edge to the number that the third side $x$ stays under.",
        scene: {
          kind: "ray",
          range: [0, 15],
          from: 6,
          to: 13,
          dir: "left",
          open: true,
          letter: "x",
        },
        no: "Add the two sides you know: $5 + 8$.",
        why: "At 13, the sides 5 and 8 would lie flat along the third side. No triangle is left.",
      },
      {
        do: "choose",
        say: "The third side is also **longer than the difference** of the other two.",
        ask: "Two sides are 5 and 8. Which length could the third side be?",
        options: ["$2$", "$3$", "$7$", "$13$"],
        right: 2,
        no: [
          "$2 + 5$ is only 7. The two short sides cannot reach across the 8.",
          "$3 + 5$ is exactly 8. The two short sides lie flat.",
          null,
          "$5 + 8$ is exactly 13. The two short sides lie flat.",
        ],
        why: "The third side is between $8 - 5$ and $8 + 5$: $3 < x < 13$.",
      },
    ],
  },
];

export default parts;
