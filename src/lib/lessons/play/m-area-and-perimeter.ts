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
        text: "A window: 8 wide, 5 tall, with a half circle on top.",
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
        text: "An L: bottom 12, left 9, top 5, short right side 4. How far is it around?",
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
    ],
  },
];

export default parts;
