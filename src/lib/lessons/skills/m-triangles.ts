import type { Lesson } from "../types";

const lesson: Lesson = {
  id: "m-triangles",
  spot: "Two triangles that share angles, a line drawn parallel to one side of a triangle, or the words similar or congruent. Some questions ask which fact proves that two triangles are similar or congruent.",
  rules: [
    "Two pairs of equal angles: similar",
    "$\\text{new side} = k \\cdot \\text{old side}$",
    "Congruent: matching sides and angles are equal",
  ],
  figure: {
    kind: "triangle",
    angles: [50, 60, 70],
    sides: ["", "", "6"],
    angleLabels: ["50°", "60°", "70°"],
    similar: 1.5,
    highlight: [2],
  },
  strategy: {
    name: "Match, then scale",
    steps: [
      "Match the corners by letter order or by equal angles. The sides across from them match.",
      "Find the scale factor from one pair of matching sides you know.",
      "Multiply the other side by that factor. Angles never change. Dilated by a scale factor means that every side is multiplied by that factor.",
      "Asked for a proof? Two pairs of equal angles prove similar. For congruent you also need sides: three sides, two sides and the angle between them, or two angles and a matching side.",
    ],
  },
  tries: [
    {
      text: "Triangle $ABC$ is similar to triangle $DEF$, with $A$, $B$ and $C$ matching $D$, $E$ and $F$. $AB = 6$, $BC = 9$ and $DE = 10$. What is $EF$?",
      choices: ["$13$", "$5.4$", "$10$", "$15$"],
      right: 3,
      why: "Match by letter order: $AB$ goes with $DE$, and $BC$ goes with $EF$. The scale factor is $\\frac{DE}{AB} = \\frac{10}{6} = \\frac{5}{3}$, so $EF = \\frac{5}{3} \\cdot 9 = 15$. 13 is the **Adding, not multiplying** trap: it adds 4 to 9.",
      twin: {
        text: "Triangle $PQR$ is similar to triangle $STU$, with $P$, $Q$ and $R$ matching $S$, $T$ and $U$. $PQ = 9$, $QR = 15$ and $ST = 6$. What is $TU$?",
        choices: ["$12$", "$10$", "$22.5$", "$6$"],
        right: 1,
        why: "Match by letter order: $PQ$ goes with $ST$, and $QR$ goes with $TU$. The scale factor is $\\frac{ST}{PQ} = \\frac{6}{9} = \\frac{2}{3}$, so $TU = \\frac{2}{3} \\cdot 15 = 10$. 12 is the **Adding, not multiplying** trap: it takes 3 off 15.",
      },
    },
    {
      text: "In triangle $ABC$, point $D$ is on $AB$ and point $E$ is on $AC$, with $DE$ parallel to $BC$. $AD = 5$, $DB = 10$ and $DE = 6$. What is $BC$?",
      choices: ["$18$", "$12$", "$16$", "$9$"],
      right: 0,
      why: "The triangles share angle $A$ and $DE$ is parallel to $BC$, so they are similar. The big side is the whole $AB = 5 + 10 = 15$, so the scale factor is $\\frac{15}{5} = 3$ and $BC = 3 \\cdot 6 = 18$. 12 is the **Part for whole** trap: it uses $\\frac{10}{5}$.",
      twin: {
        text: "In triangle $ABC$, point $D$ is on $AB$ and point $E$ is on $AC$, with $DE$ parallel to $BC$. $AD = 2$, $DB = 6$ and $DE = 5$. What is $BC$?",
        choices: ["$15$", "$11$", "$20$", "$10$"],
        right: 2,
        why: "The triangles share angle $A$ and $DE$ is parallel to $BC$, so they are similar. The big side is the whole $AB = 2 + 6 = 8$, so the scale factor is $\\frac{8}{2} = 4$ and $BC = 4 \\cdot 5 = 20$. 15 is the **Part for whole** trap: it uses $\\frac{6}{2}$.",
      },
    },
    {
      text: "In triangle $PQR$ and triangle $XYZ$, sides $PQ$ and $XY$ are each 9 inches long, and angles $P$ and $X$ each measure $50^\\circ$. Which additional fact is enough to prove that the two triangles are congruent?",
      choices: [
        "Sides $QR$ and $YZ$ have the same length.",
        "Angles $P$ and $R$ have the same measure.",
        "Sides $PR$ and $XZ$ have the same length.",
        "No additional fact is needed.",
      ],
      right: 2,
      why: "Angle $P$ is between $PQ$ and $PR$, and angle $X$ is between $XY$ and $XZ$. With $PR = XZ$, two sides and the angle between them match, so the triangles are congruent. With $QR = YZ$, the angle is not between the two sides, and two different triangles can fit. Angles $P$ and $R$ are both in triangle $PQR$ and say nothing about $XYZ$. One side and one angle are not enough.",
      twin: {
        text: "In triangle $ABC$ and triangle $DEF$, sides $BC$ and $EF$ are each 12 inches long, and angles $B$ and $E$ each measure $70^\\circ$. Which additional fact is enough to prove that the two triangles are congruent?",
        choices: [
          "Sides $AB$ and $DE$ have the same length.",
          "Sides $AC$ and $DF$ have the same length.",
          "Angles $A$ and $B$ have the same measure.",
          "No additional fact is needed.",
        ],
        right: 0,
        why: "Angle $B$ is between $BC$ and $AB$, and angle $E$ is between $EF$ and $DE$. With $AB = DE$, two sides and the angle between them match, so the triangles are congruent. With $AC = DF$, the angle is not between the two sides, and two different triangles can fit. Angles $A$ and $B$ are both in triangle $ABC$ and say nothing about $DEF$. One side and one angle are not enough.",
      },
    },
  ],
  traps: [
    {
      name: "Mismatched sides",
      text: "Match sides by equal angles or by letter order, never by where they sit on the page. A figure may be turned or flipped.",
    },
    {
      name: "Part for whole",
      text: "With a triangle inside a triangle, the big triangle's side is the whole side. Say $D$ is on $AB$, $DE$ is parallel to $BC$, $AD = 4$, $DB = 8$ and $DE = 5$. Then $\\frac{8}{4}$ uses only a piece and gives 10 for $BC$ instead of 15.",
    },
    {
      name: "Adding, not multiplying",
      text: "Similar sides change by multiplying. If one side shrinks from 8 to 6, a side of 12 does not lose 2 as well. The side of 12 becomes $0.75 \\cdot 12 = 9$, not 10.",
    },
  ],
  tip: {
    kind: "calculator",
    title: "Type it without fractions",
    steps: [
      "Write the proportion by hand, matching sides by letter order. If sides of 8 and 12 match sides of 6 and $x$, then $\\frac{x}{12} = \\frac{6}{8}$.",
      "Cross-multiply it, then type it with $x$ for the missing side. The calculator draws a vertical line at the answer.",
      "Typing it with fractions is risky: after a slash, everything you type lands in the bottom until you press the right arrow.",
    ],
    type: ["8x = 6*12"],
    note: "The line lands at $x = 9$. This is usually faster by hand: $\\frac{6}{8} = 0.75$, and $0.75 \\cdot 12 = 9$.",
  },
  quiz: [
    {
      text: "Triangle $ABC$ is congruent to triangle $DEF$, with $A$, $B$ and $C$ matching $D$, $E$ and $F$. $AB = 5$, $BC = 8$, and the perimeter of triangle $ABC$ is 22. What is the length of $DF$?",
      choices: ["$5$", "$8$", "$9$", "$13$"],
      right: 2,
      why: "Congruent triangles have equal matching sides, and by letter order $DF$ matches $AC$. The perimeter gives $AC = 22 - 5 - 8 = 9$, so $DF = 9$. The tempting 8 is the **Mismatched sides** trap: it matches $DF$ with $BC$. 5 matches $DF$ with $AB$. 13 stops at $5 + 8$ and never subtracts from 22.",
      subject: "math",
    },
    {
      text: "Triangle $RST$ is similar to triangle $UVW$, with $R$, $S$ and $T$ matching $U$, $V$ and $W$. $RS = 9$, $ST = 15$ and $UV = 6$. To find $VW$, what should you do first?",
      choices: [
        "Find the scale factor $\\frac{6}{15}$, from $UV$ and $ST$.",
        "Find the scale factor $\\frac{6}{9}$, from $UV$ and $RS$.",
        "Subtract $9 - 6 = 3$, then take 3 from $ST$.",
        "Find the third angle of triangle $RST$.",
      ],
      right: 1,
      why: "By letter order, $UV$ matches $RS$, so the scale factor is $\\frac{6}{9}$, and then $VW = \\frac{6}{9} \\cdot 15 = 10$. The factor $\\frac{6}{15}$ is the **Mismatched sides** trap: $UV$ does not match $ST$. Subtracting 3 is the **Adding, not multiplying** trap. The third angle is true but does not help find a side.",
      subject: "math",
    },
    {
      text: "Triangle $ABC$ is similar to triangle $DEF$, with $A$, $B$ and $C$ matching $D$, $E$ and $F$. $AB = 4$, $BC = 7$ and $DE = 10$. Leo says $EF = 13$, because $DE$ is 6 more than $AB$. What is his mistake?",
      choices: [
        "He matched $DE$ with $BC$ instead of with $AB$.",
        "He should have used $\\frac{4}{10}$ as the factor, so $EF = 2.8$.",
        "He should have subtracted, so $EF = 7 - 6 = 1$.",
        "Similar sides multiply, not add, so $EF = 2.5 \\cdot 7 = 17.5$.",
      ],
      right: 3,
      why: "Leo fell for Adding, not multiplying. The scale factor is $\\frac{10}{4} = 2.5$, so $EF = 2.5 \\cdot 7 = 17.5$. He did match $DE$ with $AB$ correctly. The factor $\\frac{4}{10}$ is upside down: $DEF$ is the bigger triangle, so its sides must be longer. Subtracting 6 repeats his mistake in the other direction.",
      subject: "math",
    },
    {
      text: "Which pair of triangles must be similar?",
      choices: [
        "Two triangles that each have a $50^\\circ$ angle and a $60^\\circ$ angle.",
        "Two triangles that each have a side of 5 and a side of 8.",
        "Two triangles that each have a $50^\\circ$ angle.",
        "Two triangles with the same perimeter.",
      ],
      right: 0,
      why: "With two angles known, the third is $180 - 50 - 60 = 70$ in both, so all three angles match and the triangles are similar. Two equal sides can still meet at any angle, so the shapes can differ. One shared angle leaves the other two free. The same perimeter says nothing about shape.",
      subject: "math",
    },
    {
      text: "Segments $AE$ and $BD$ intersect at point $C$, and segment $AB$ is parallel to segment $DE$. If $AB = 6$, $AC = 4$ and $CE = 10$, what is the length of $DE$?",
      choices: ["$2.4$", "$12$", "$15$", "$25$"],
      right: 2,
      why: "Angles $ACB$ and $ECD$ are vertical, and the parallel sides make angle $A$ equal angle $E$, so triangle $ABC$ is similar to triangle $EDC$. $AC$ matches $EC$, so $k = \\frac{10}{4} = 2.5$ and $DE = 2.5 \\cdot 6 = 15$. 12 is the **Adding, not multiplying** trap. 2.4 flips the factor. 25 multiplies $CE$ instead of $AB$, a case of Mismatched sides.",
      subject: "math",
    },
  ],
};

export default lesson;
