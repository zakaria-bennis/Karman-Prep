import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-units-and-conversions-cancel",
    title: "Put the unit you want gone on the other side",
    steps: [
      {
        do: "fill",
        say: "Units cancel like numbers: one on top, one below.",
        ask: "Turn 3 hours into minutes. Which one makes hours cancel?",
        text: "$3 \\text{ hr}$ times []",
        tiles: [
          "$\\frac{1 \\text{ hr}}{60 \\text{ min}}$",
          "$\\frac{60 \\text{ min}}{1 \\text{ hr}}$",
        ],
        right: 1,
        no: ["Hours are on top twice, so nothing cancels.", null],
        why: "Hours above and hours below cancel. Minutes are left: 180.",
      },
      {
        do: "fill",
        say: "Now hours are on the **bottom**, so the new one goes on top.",
        ask: "Turn 90 miles per hour into miles per minute.",
        text: "$\\frac{90 \\text{ mi}}{1 \\text{ hr}}$ times []",
        tiles: [
          "$\\frac{1 \\text{ hr}}{60 \\text{ min}}$",
          "$\\frac{60 \\text{ min}}{1 \\text{ hr}}$",
        ],
        right: 0,
        no: [null, "Hours are on the bottom twice, so nothing cancels."],
        why: "Hours cancel, and it is 90 miles in 60 minutes: 1.5 miles per minute.",
      },
      {
        do: "choose",
        say: "**Square** units convert twice, once for each side.",
        ask: "1 foot is 12 inches. How many square inches in 1 square foot?",
        options: ["$12$", "$24$", "$144$"],
        right: 2,
        no: [
          "That is one strip along the edge. The square is 12 strips.",
          "A square 12 by 12 holds more than that. Multiply the sides.",
          null,
        ],
        why: "12 inches by 12 inches is 144 little squares.",
      },
    ],
  },
  {
    id: "m-units-and-conversions-chain",
    title: "Cancel the units",
    steps: [
      {
        do: "work",
        say: "Two units to change, so two factors.",
        text: "22 feet per second, in miles per hour. A mile is 5,280 feet.",
        lines: [
          {
            say: "Seconds to hours",
            show: "$\\frac{22 \\text{ ft}}{1 \\text{ s}} \\cdot \\frac{3600 \\text{ s}}{1 \\text{ hr}}$",
            wrong: [
              "$\\frac{22 \\text{ ft}}{1 \\text{ s}} \\cdot \\frac{1 \\text{ hr}}{3600 \\text{ s}}$",
            ],
            no: ["Seconds are below, so they have to be on top here to cancel."],
          },
          {
            say: "Feet to miles",
            show: "$\\cdot \\frac{1 \\text{ mi}}{5280 \\text{ ft}}$",
            wrong: ["$\\cdot \\frac{5280 \\text{ ft}}{1 \\text{ mi}}$"],
            no: ["Feet are on top, so they have to be below here to cancel."],
          },
          {
            say: "Tops over bottoms",
            show: "$\\frac{22 \\cdot 3600}{5280} = 15$",
            wrong: ["$\\frac{22 \\cdot 5280}{3600} \\approx 32.3$"],
            no: ["5,280 is on the bottom, so divide by it."],
          },
        ],
        why: "15 miles per hour. The units showed what to multiply and what to divide.",
      },
      {
        do: "work",
        say: "Change the units **before** you divide.",
        text: "540 grams of a metal fill 0.2 liters. One liter is 1,000 cubic centimeters. How many grams per cubic centimeter is that?",
        lines: [
          {
            say: "Liters to cubic centimeters",
            show: "$0.2 \\cdot 1000 = 200$",
            wrong: ["$0.2 \\div 1000 = 0.0002$"],
            no: ["One liter is 1,000 cubic centimeters, so the number gets bigger, not smaller."],
          },
          {
            say: "Grams per cubic centimeter",
            show: "$\\frac{540}{200} = 2.7$",
            wrong: ["$\\frac{200}{540} \\approx 0.37$"],
            no: ["Grams per: grams go on top."],
          },
        ],
        why: "2.7 grams in each cubic centimeter.",
      },
    ],
  },
  {
    id: "m-units-and-conversions-power",
    title: "Square units, cubic units and density",
    steps: [
      {
        do: "choose",
        say: "**Cubic** units convert three times: length, width and height.",
        ask: "1 yard is 3 feet. How many cubic feet are in 1 cubic yard?",
        options: ["$3$", "$9$", "$27$"],
        right: 2,
        no: [
          "That converts only the length.",
          "That is 1 square yard, the floor of the block. The block is also 3 feet tall.",
          null,
        ],
        why: "3 feet by 3 feet by 3 feet: $3^3 = 27$.",
      },
      {
        do: "work",
        say: "From the small square unit to the big square unit, **divide**.",
        text: "A rug covers 2,160 square inches. How many square feet does the rug cover?",
        lines: [
          {
            say: "Square inches in 1 square foot",
            show: "$12 \\cdot 12 = 144$",
            wrong: ["$12 + 12 = 24$"],
            no: ["A square foot is 12 rows of 12 square inches, so multiply."],
          },
          {
            say: "Square feet in the rug",
            show: "$\\frac{2160}{144} = 15$",
            wrong: ["$\\frac{2160}{12} = 180$", "$2160 \\cdot 144 = 311{,}040$"],
            no: [
              "That converts only one side. Square units convert twice.",
              "A square foot is bigger than a square inch, so the rug has fewer of them.",
            ],
          },
        ],
        why: "15 square feet. Bigger units, so a smaller number.",
      },
      {
        do: "work",
        say: "**Mass** is density times volume. The volume units cancel.",
        text: "A wooden cube has edges of 4 centimeters and a density of 0.5 grams per cubic centimeter. What is its mass?",
        figure: { kind: "solid", shape: "cube", labels: { s: "4" } },
        lines: [
          {
            say: "The volume",
            show: "$4^3 = 64$",
            wrong: ["$4 \\cdot 3 = 12$"],
            no: ["Multiply length, width and height: 4 times 4 times 4."],
          },
          {
            say: "The mass",
            show: "$0.5 \\cdot 64 = 32$",
            wrong: ["$\\frac{64}{0.5} = 128$"],
            no: [
              "Dividing does not cancel the cubic centimeters. Multiply grams per cubic centimeter by cubic centimeters.",
            ],
          },
        ],
        why: "32 grams: each of the 64 cubic centimeters has a mass of half a gram.",
      },
    ],
  },
];

export default parts;
