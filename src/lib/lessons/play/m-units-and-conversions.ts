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
        text: "540 grams fill 0.2 liters. How many grams per cubic centimeter? A liter is 1,000 of them.",
        lines: [
          {
            say: "Liters to cubic centimeters",
            show: "$0.2 \\cdot 1000 = 200$",
            wrong: ["$0.2 \\div 1000 = 0.0002$"],
            no: ["A liter is 1,000 of them, so there are more of them, not fewer."],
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
];

export default parts;
