import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-volume-and-surface-area-shapes",
    title: "A cone is one third of its cylinder",
    steps: [
      {
        do: "choose",
        say: "Fill a cone with water and pour it into the cylinder around it.",
        ask: "How full is the cylinder?",
        figure: { kind: "solid", shape: "cone", labels: { r: "r", h: "h" } },
        options: ["Half full", "A third full", "Two thirds full"],
        right: 1,
        no: [
          "Less than that. The cone gets thin toward the top.",
          null,
          "Less than that. The cone gets thin toward the top.",
        ],
        why: "Three cones fill one cylinder: $V = \\frac{1}{3}\\pi r^2 h$.",
      },
      {
        do: "sort",
        say: "Pointed solids get the $\\frac{1}{3}$. Straight ones do not.",
        ask: "Which ones get it?",
        bins: ["Gets a third", "Does not"],
        cards: [
          { text: "cylinder", bin: 1, no: "It is just as wide at the top: base times height." },
          { text: "pyramid", bin: 0, no: "It comes to a point, so it is a third of its prism." },
          { text: "box", bin: 1, no: "It is just as wide at the top: base times height." },
          { text: "cone", bin: 0, no: "It comes to a point, so it is a third of its cylinder." },
        ],
        why: "Straight sides: base times height. A point: a third of that.",
      },
    ],
  },
  {
    id: "m-volume-and-surface-area-solve",
    title: "Formula, then solve",
    steps: [
      {
        do: "work",
        say: "Write the formula, put the numbers in, keep the $\\pi$.",
        text: "A can is 6 inches across and 10 inches tall. How much does it hold?",
        figure: { kind: "solid", shape: "cylinder", labels: { r: "3", h: "10" } },
        lines: [
          {
            say: "The radius",
            show: "$r = 3$",
            wrong: ["$r = 6$"],
            no: ["6 goes all the way across. The radius is half of that."],
          },
          {
            say: "Put it in $\\pi r^2 h$",
            show: "$\\pi(3)^2(10)$",
            wrong: ["$\\pi(3)(10)^2$"],
            no: ["The radius is squared, not the height."],
          },
          {
            say: "Work it out",
            show: "$90\\pi$",
            wrong: ["$60\\pi$"],
            no: ["$3^2$ is 9, not 6."],
          },
        ],
        why: "90$\\pi$ cubic inches.",
      },
      {
        do: "work",
        say: "Know the volume? Run it **backward**.",
        text: "A cone holds $96\\pi$ and is 8 tall. What is its radius?",
        at: { r: 6 },
        lines: [
          {
            say: "Put in what you know",
            show: "$96\\pi = \\frac{1}{3}\\pi r^2(8)$",
            wrong: ["$96\\pi = \\pi r^2(8)$"],
            no: ["That is the cylinder. A cone needs the $\\frac{1}{3}$."],
          },
          {
            say: "Drop the $\\pi$, times 3",
            show: "$288 = 8r^2$",
            wrong: ["$32 = 8r^2$"],
            no: ["To undo a third, multiply by 3. Do not divide."],
          },
          { say: "Divide by 8", show: "$r^2 = 36$" },
          {
            say: "The radius",
            show: "$r = 6$",
            wrong: ["$r = 18$", "$r = 36$"],
            no: ["Take the root of 36. Do not halve it.", "36 is $r^2$, not $r$."],
          },
        ],
        why: "$\\frac{1}{3} \\cdot 36 \\cdot 8 = 96$.",
      },
      {
        do: "choose",
        say: "**Volume** is what it holds. **Surface area** is what covers it.",
        ask: "You need paper for the label around a can. Which one is it?",
        options: ["Volume", "Surface area"],
        right: 1,
        no: ["That is how much soup it holds.", null],
        why: "The label covers the outside, so it is part of the surface area.",
      },
    ],
  },
  {
    id: "m-volume-and-surface-area-cover",
    title: "Surface area: add every face",
    steps: [
      {
        do: "choose",
        say: "Peel the label off a can and lay the label flat. The label is a **rectangle**.",
        ask: "One side is the height, 10. How long is the side that went around the can?",
        figure: { kind: "solid", shape: "cylinder", labels: { r: "3", h: "10" } },
        options: ["$3\\pi$", "$6\\pi$", "$9\\pi$"],
        right: 1,
        no: [
          "The distance around a circle is $2\\pi r$, with the 2.",
          null,
          "That is $\\pi r^2$, the area of the lid.",
        ],
        why: "The label goes once around the circle: $2\\pi(3) = 6\\pi$.",
      },
      {
        do: "work",
        say: "A can has three pieces: the side, the top and the bottom.",
        text: "A closed can has a radius of 3 and a height of 10. What is its surface area?",
        figure: { kind: "solid", shape: "cylinder", labels: { r: "3", h: "10" } },
        lines: [
          {
            say: "The side, laid flat",
            show: "$2\\pi(3)(10) = 60\\pi$",
            wrong: ["$\\pi(3)^2(10) = 90\\pi$"],
            no: ["That is the volume. The side is the distance around times the height."],
          },
          {
            say: "The top and the bottom",
            show: "$2 \\cdot \\pi(3)^2 = 18\\pi$",
            wrong: ["$\\pi(3)^2 = 9\\pi$"],
            no: ["That is the top only. A closed can has a bottom too."],
          },
          {
            say: "All three pieces",
            show: "$60\\pi + 18\\pi = 78\\pi$",
          },
        ],
        why: "In one line: $2\\pi rh + 2\\pi r^2$. An open cup has only one circle.",
      },
      {
        do: "work",
        say: "A box has 6 faces, in **3 pairs**.",
        text: "A box is 5 long, 4 wide and 3 tall. What is its surface area?",
        figure: { kind: "solid", shape: "prism", labels: { l: "5", w: "4", h: "3" } },
        lines: [
          {
            say: "One face of each pair",
            show: "$5 \\cdot 4 + 5 \\cdot 3 + 4 \\cdot 3 = 47$",
            wrong: ["$5 \\cdot 4 \\cdot 3 = 60$"],
            no: ["That is how much the box holds. Add the areas of the faces."],
          },
          {
            say: "Each face has a twin",
            show: "$2 \\cdot 47 = 94$",
            wrong: ["$6 \\cdot 47 = 282$"],
            no: ["The 47 already covers three faces. Only their three twins are missing."],
          },
        ],
        why: "The top matches the bottom, the front matches the back, and the left matches the right.",
      },
      {
        do: "work",
        say: "Know the volume? Find a **length** first. Then cover the faces.",
        text: "A cube has a volume of 64. What is its surface area?",
        lines: [
          {
            say: "One edge",
            show: "$\\sqrt[3]{64} = 4$",
            wrong: ["$\\sqrt{64} = 8$"],
            no: ["The volume is edge times edge times edge, so take the cube root."],
          },
          {
            say: "One face",
            show: "$4^2 = 16$",
            wrong: ["$4 \\cdot 3 = 12$"],
            no: ["A face is a square: 4 times 4."],
          },
          {
            say: "All the faces",
            show: "$6 \\cdot 16 = 96$",
            wrong: ["$4 \\cdot 16 = 64$"],
            no: ["Count the top and the bottom too. A cube has 6 faces."],
          },
        ],
        why: "6 equal faces of 16 make 96.",
      },
    ],
  },
];

export default parts;
