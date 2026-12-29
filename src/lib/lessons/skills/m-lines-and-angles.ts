import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-lines-and-angles",
  spot: "Two parallel lines with a third line crossing both, or a triangle or another shape with some of its angles given and one missing.",
  rules: [
    "Parallel lines: acute = acute",
    "Acute + obtuse $= 180^\\circ$",
    "Vertical angles: equal",
    "Triangle: $A + B + C = 180^\\circ$",
    "$n$ sides: $(n - 2) \\cdot 180^\\circ$",
  ],
  figure: {
    kind: "angles",
    tilt: 65,
    labels: { 1: "115°", 2: "65°", 5: "115°", 6: "65°" },
    highlight: [2, 6],
  },
  strategy: {
    name: "Equal, or a sum",
    steps: [
      "Parallel lines: two acute angles are equal, and two obtuse angles are equal. One of each adds to $180^\\circ$.",
      "Any two lines that cross: angles across from each other are equal, and angles side by side add to $180^\\circ$.",
      "Triangle: the three angles add to $180^\\circ$. Equal sides are across from equal angles.",
      "More sides: the angles add to $(n - 2) \\cdot 180^\\circ$.",
      "Write the equation and solve for $x$. Then answer what the question asks for.",
    ],
  },
  tries: [
    {
      text: "Two parallel lines are cut by a transversal. Two acute angles, one at each crossing, measure $(4x - 5)^\\circ$ and $(2x + 35)^\\circ$. What is the measure of each of these angles?",
      choices: ["$20^\\circ$", "$105^\\circ$", "$75^\\circ$", "$95^\\circ$"],
      right: 2,
      why: "Two acute angles are equal, so $4x - 5 = 2x + 35$ and $x = 20$. Put it back in: $4(20) - 5 = 75$. 20 is the **Answering with x** trap: it is $x$, not the angle.",
      twin: {
        text: "Two parallel lines are cut by a transversal. Two acute angles, one at each crossing, measure $(5x - 12)^\\circ$ and $(2x + 24)^\\circ$. What is the measure of each of these angles?",
        choices: ["$48^\\circ$", "$12^\\circ$", "$132^\\circ$", "$108^\\circ$"],
        right: 0,
        why: "Two acute angles are equal, so $5x - 12 = 2x + 24$ and $x = 12$. Put it back in: $5(12) - 12 = 48$. 12 is the **Answering with x** trap: it is $x$, not the angle.",
      },
    },
    {
      text: "In triangle $ABC$, sides $AB$ and $AC$ have the same length. Angle $A$ measures $(4x)^\\circ$ and angle $B$ measures $(2x + 10)^\\circ$. What is the measure of angle $A$?",
      choices: ["$20^\\circ$", "$80^\\circ$", "$50^\\circ$", "$100^\\circ$"],
      right: 1,
      why: "$AB = AC$, so angles $B$ and $C$ are equal. The three angles add to 180°: $4x + 2(2x + 10) = 180$, so $8x + 20 = 180$ and $x = 20$. Angle $A$ is $4(20) = 80$. 20 is the **Answering with x** trap. 50° is angle $B$. 100° is the outside angle at $A$.",
      twin: {
        text: "In triangle $PQR$, sides $PQ$ and $PR$ have the same length. Angle $P$ measures $(3x + 12)^\\circ$ and angle $Q$ measures $(x + 24)^\\circ$. What is the measure of angle $P$?",
        choices: ["$48^\\circ$", "$24^\\circ$", "$96^\\circ$", "$84^\\circ$"],
        right: 3,
        why: "$PQ = PR$, so angles $Q$ and $R$ are equal. The three angles add to 180°: $3x + 12 + 2(x + 24) = 180$, so $5x + 60 = 180$ and $x = 24$. Angle $P$ is $3(24) + 12 = 84$. 24 is the **Answering with x** trap. 48° is angle $Q$. 96° is the outside angle at $P$.",
      },
    },
    {
      text: "Four of the angles in a shape with 5 sides measure $100^\\circ$, $110^\\circ$, $120^\\circ$ and $95^\\circ$. What is the measure of the fifth angle?",
      choices: ["$115^\\circ$", "$72^\\circ$", "$108^\\circ$", "$295^\\circ$"],
      right: 0,
      why: "A shape with 5 sides splits into $5 - 2 = 3$ triangles, so its angles add to $3 \\cdot 180 = 540$. The four given angles add to 425, and $540 - 425 = 115$. 108° divides 540 by 5, but these angles are not all equal. 295° uses 4 triangles, and 72° divides 360 by 5.",
      twin: {
        text: "Five of the angles in a shape with 6 sides measure $130^\\circ$, $125^\\circ$, $100^\\circ$, $140^\\circ$ and $95^\\circ$. What is the measure of the sixth angle?",
        choices: ["$60^\\circ$", "$120^\\circ$", "$130^\\circ$", "$310^\\circ$"],
        right: 2,
        why: "A shape with 6 sides splits into $6 - 2 = 4$ triangles, so its angles add to $4 \\cdot 180 = 720$. The five given angles add to 590, and $720 - 590 = 130$. 120° divides 720 by 6, but these angles are not all equal. 310° uses 5 triangles, and 60° divides 360 by 6.",
      },
    },
  ],
  traps: [
    {
      name: "Equal or supplementary",
      text: "An acute angle never equals an obtuse one. If an obtuse angle is $(5x - 30)^\\circ$ and an acute angle is $(3x + 10)^\\circ$, setting them equal gives $x = 20$ and a wrong angle of 70°. Decide acute or obtuse before you write anything.",
    },
    {
      name: "Answering with x",
      text: "Most questions ask for an angle, not $x$. After you solve, put $x$ back in. The value of $x$ is almost always one of the wrong choices.",
    },
    {
      name: "The wrong equal pair",
      text: "When two sides of a triangle are equal, the equal angles are across from those two sides. The angle between the two equal sides is the odd one.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Solve it in one line",
    steps: [
      "Decide by hand whether the angles are equal or add to 180°.",
      "Type the equation with $x$ as one line. The calculator draws a vertical line at the answer.",
      "Zoom out if no line appears, then put $x$ back in to find the angle.",
    ],
    type: ["3x + 10 + 5x - 30 = 180"],
    note: "The line lands at $x = 25$. The calculator solves whatever you type, so it cannot catch the **Equal or supplementary** trap. An equation like $8x - 20 = 180$ is faster by hand.",
  },
  quiz: [
    {
      text: "One acute angle of a right triangle measures $37^\\circ$. What is the measure of the other acute angle?",
      choices: ["$37^\\circ$", "$53^\\circ$", "$63^\\circ$", "$143^\\circ$"],
      right: 1,
      why: "The three angles add to 180°, and the right angle takes 90° of that sum. The two acute angles share the other 90°: $90 - 37 = 53$. The tempting 143° is $180 - 37$, which forgets the right angle. 63° is a subtraction slip. 37° would mean that the two acute angles are equal, and then each one is 45°.",
      subject: "math",
    },
    {
      text: "Two parallel lines are cut by a transversal. One acute angle measures $(2x + 6)^\\circ$ and one obtuse angle measures $(4x + 18)^\\circ$. What is the measure of the obtuse angle?",
      choices: ["$26^\\circ$", "$58^\\circ$", "$104^\\circ$", "$122^\\circ$"],
      right: 3,
      why: "One acute and one obtuse angle add to 180°: $6x + 24 = 180$, so $x = 26$. The obtuse angle is $4(26) + 18 = 122$. The tempting 26° is the **Answering with x** trap. 58° is the acute angle, not the one asked for. 104° forgets to add the 18 after multiplying.",
      subject: "math",
    },
    {
      text: "Two sides of a triangle have lengths of 6 and 11. Which length could NOT be the length of the third side?",
      choices: ["$5$", "$6$", "$12$", "$16$"],
      right: 0,
      why: "The third side must be longer than the difference, $11 - 6 = 5$, and shorter than the sum, $11 + 6 = 17$. A side of exactly 5 does not work: $5 + 6 = 11$, so the two short sides lie flat along the long side. 6, 12 and 16 are all between 5 and 17. The tempting 16 is less than 17, so a triangle is still possible.",
      subject: "math",
    },
    {
      text: "Two parallel lines are cut by a transversal. An acute angle measures $(3x + 5)^\\circ$ and an obtuse angle measures $(5x - 1)^\\circ$. Maya writes $3x + 5 = 5x - 1$ and gets $x = 3$. What is wrong with her work?",
      choices: [
        "She should have set the sum of the angles equal to 360.",
        "She made an algebra slip; her equation gives $x = 2$.",
        "An acute and an obtuse angle add to 180; they are not equal.",
        "She should have given the angle, 14°, instead of $x$.",
      ],
      right: 2,
      why: "Maya fell for Equal or supplementary. One acute and one obtuse angle add to 180°: $8x + 4 = 180$, so $x = 22$, giving 71° and 109°. Her algebra is fine, since her equation does give $x = 3$. A sum of 360 is for a full turn. The 14° choice fixes Answering with x, but her equation was wrong to begin with.",
      subject: "math",
    },
    {
      text: "In triangle $ABC$, side $BC$ is extended past $C$ to point $D$. Angle $A$ measures $(3x - 4)^\\circ$, angle $B$ measures $(2x + 10)^\\circ$ and angle $ACD$ measures $126^\\circ$. What is the measure of angle $A$?",
      choices: ["$24^\\circ$", "$54^\\circ$", "$58^\\circ$", "$68^\\circ$"],
      right: 3,
      why: "Angle $ACD$ is an outside angle, so it equals the two far inside angles added together: $3x - 4 + 2x + 10 = 126$. Then $5x + 6 = 126$, so $x = 24$ and angle $A$ is $3(24) - 4 = 68$. 24° is the **Answering with x** trap. 58° is angle $B$. 54° is the inside angle at $C$, $180 - 126$.",
      subject: "math",
    },
  ],
};

export default lesson;
