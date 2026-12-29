import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-area-and-perimeter-in-around",
    title: "Area fills the inside. Perimeter goes around",
    steps: [
      {
        do: "sort",
        say: "Read which one the question wants.",
        ask: "Area, or perimeter?",
        bins: ["Area", "Perimeter"],
        cards: [
          { text: "tile for a floor", bin: 0, no: "Tile covers the inside." },
          { text: "a fence for a garden", bin: 1, no: "A fence goes around the edge." },
          { text: "paint for a wall", bin: 0, no: "Paint covers the inside." },
          { text: "a frame for a picture", bin: 1, no: "A frame goes around the edge." },
        ],
        why: "Covering is area. Going around is perimeter.",
      },
      {
        do: "choose",
        say: "For a perimeter, count only the **outside** edges.",
        ask: "A half circle sits on top of a rectangle. Which edge do you leave out?",
        figure: {
          kind: "shape",
          shape: "rect-with-semicircle",
          labels: ["8", "5"],
          perimeter: true,
        },
        options: ["The curved edge", "The edge where the two meet", "The bottom edge"],
        right: 1,
        no: [
          "You would walk along the curve, so it counts.",
          null,
          "You would walk along the bottom, so it counts.",
        ],
        why: "That edge is inside the shape now. The curve takes its place.",
      },
    ],
  },
  {
    id: "m-area-and-perimeter-split",
    title: "Split, then add",
    steps: [
      {
        do: "work",
        say: "Split it into shapes you know. Then add them.",
        text: "A window is 8 feet wide and 5 feet tall, with a half circle on top. What is its area?",
        figure: { kind: "shape", shape: "rect-with-semicircle", labels: ["8", "5"] },
        lines: [
          {
            say: "The rectangle",
            show: "$8 \\cdot 5 = 40$",
            wrong: ["$2(8 + 5) = 26$"],
            no: ["That goes around it. Area is width times height."],
          },
          {
            say: "The circle's radius",
            show: "$r = 4$",
            wrong: ["$r = 8$"],
            no: ["8 goes all the way across. The radius is half of that."],
          },
          {
            say: "Half the circle",
            show: "$\\frac{1}{2}\\pi(4)^2 = 8\\pi$",
            wrong: ["$\\pi(4)^2 = 16\\pi$"],
            no: ["That is the whole circle. Only half is there."],
          },
          { say: "Together", show: "$40 + 8\\pi$" },
        ],
        why: "$40 + 8\\pi$ square feet. Leave the $\\pi$ in, as the choices do.",
      },
      {
        do: "work",
        say: "Some edges have no number yet. Find them first.",
        text: "An L shape: bottom 12 feet, left 9 feet, top 5 feet, short right side 4 feet. What is its perimeter?",
        figure: {
          kind: "shape",
          shape: "l-shape",
          labels: ["12", "4", "", "", "5", "9"],
          perimeter: true,
        },
        lines: [
          {
            say: "The missing flat edge",
            show: "$12 - 5 = 7$",
            wrong: ["$12 + 5 = 17$"],
            no: ["The top and this edge together are as long as the bottom."],
          },
          {
            say: "The missing upright edge",
            show: "$9 - 4 = 5$",
            wrong: ["$9 + 4 = 13$"],
            no: ["The two right sides together are as tall as the left."],
          },
          {
            say: "All six edges",
            show: "$12 + 4 + 7 + 5 + 5 + 9 = 42$",
            wrong: ["$12 + 9 + 5 + 4 = 30$"],
            no: ["Two edges are missing: the 7 and the 5 you just found."],
          },
        ],
        why: "42 feet, all the way around.",
      },
      {
        do: "work",
        say: "A piece is cut out? Take its area **away**.",
        text: "A rectangle is 12 by 8. A circle with a radius of 3 is cut out of the rectangle. What area is left?",
        figure: {
          kind: "shape",
          shape: "rect-minus-circle",
          labels: ["12", "8", "", "", "3"],
        },
        lines: [
          {
            say: "The rectangle",
            show: "$12 \\cdot 8 = 96$",
            wrong: ["$2(12 + 8) = 40$"],
            no: ["That is the perimeter. Area is width times height."],
          },
          {
            say: "The circle",
            show: "$\\pi(3)^2 = 9\\pi$",
            wrong: ["$2\\pi(3) = 6\\pi$"],
            no: ["That is the distance around the circle, not its area."],
          },
          {
            say: "What is left",
            show: "$96 - 9\\pi$",
            wrong: ["$96 + 9\\pi$"],
            no: ["The circle is a hole, so its area comes off."],
          },
        ],
        why: "$96 - 9\\pi$ is about 67.7, less than the whole rectangle.",
      },
    ],
  },
  {
    id: "m-area-and-perimeter-missing",
    title: "Know the area or the perimeter? Find the side",
    steps: [
      {
        do: "work",
        say: "Know the perimeter? Take away the sides you know.",
        text: "A triangle has a perimeter of 30. Two of its sides are 8 and 12. How long is the third side, $x$?",
        at: { x: 10 },
        lines: [
          {
            say: "All three sides add to 30",
            show: "$8 + 12 + x = 30$",
            wrong: ["$8 \\cdot 12 \\cdot x = 30$"],
            no: ["A perimeter adds the sides. Do not multiply them."],
          },
          { say: "Take away 20", show: "$x = 10$" },
        ],
        why: "$8 + 12 + 10 = 30$.",
      },
      {
        do: "work",
        say: "Write the area formula. Then put in what you know.",
        text: "A triangle has an area of 54 and a base of 12. What is its height?",
        figure: { kind: "shape", shape: "triangle", labels: ["12"], height: "h" },
        at: { h: 9 },
        lines: [
          {
            say: "Put 54 and 12 in the formula",
            show: "$54 = \\frac{1}{2}(12)h$",
            wrong: ["$54 = 12h$"],
            no: ["That is a rectangle. A triangle is half of the rectangle around it."],
          },
          { say: "Half of 12", show: "$54 = 6h$" },
          {
            say: "Solve",
            show: "$h = 9$",
            wrong: ["$h = 48$"],
            no: ["6 times $h$ is 54, so divide by 6. Do not subtract."],
          },
        ],
        why: "$\\frac{1}{2} \\cdot 12 \\cdot 9 = 54$.",
      },
      {
        do: "work",
        say: "For a circle, always find the **radius** first.",
        text: "The circumference of a circle is $18\\pi$. What is the area of the circle?",
        lines: [
          {
            say: "The distance around",
            show: "$2\\pi r = 18\\pi$",
            wrong: ["$\\pi r^2 = 18\\pi$"],
            no: ["$\\pi r^2$ is the area. The distance around is $2\\pi r$."],
          },
          {
            say: "The radius",
            show: "$r = 9$",
            wrong: ["$r = 18$"],
            no: ["18 is the diameter. Divide by the 2 as well."],
          },
          {
            say: "The area",
            show: "$\\pi(9)^2 = 81\\pi$",
            wrong: ["$\\pi(18) = 18\\pi$"],
            no: ["Square the 9. Do not double the 9."],
          },
        ],
        why: "A radius of 9 gives a circumference of $18\\pi$ and an area of $81\\pi$.",
      },
    ],
  },
];

export default parts;
