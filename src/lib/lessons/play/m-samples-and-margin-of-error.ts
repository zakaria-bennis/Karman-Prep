import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "m-samples-and-margin-of-error-range",
    title: "The estimate, give or take the margin",
    steps: [
      {
        do: "work",
        say: "A margin of error goes **both ways**.",
        text: "56% of a random sample support a park. The margin of error is 4 points.",
        lines: [
          {
            say: "The low end",
            show: "$56 - 4 = 52\\%$",
            wrong: ["$56 - 2 = 54\\%$"],
            no: ["The whole margin goes down, not half of it."],
          },
          {
            say: "The high end",
            show: "$56 + 4 = 60\\%$",
            wrong: ["$56 + 2 = 58\\%$"],
            no: ["The whole margin goes up, not half of it."],
          },
        ],
        why: "The true number is likely between 52% and 60%.",
      },
      {
        do: "sort",
        say: "A sample can never be **certain**.",
        ask: "Is it fair to say?",
        bins: ["Fair", "Too sure"],
        cards: [
          {
            text: "It is plausible that 52% to 60% support it.",
            bin: 0,
            no: "Plausible, and inside the range. That is all a sample can say.",
          },
          { text: "Exactly 56% support it.", bin: 1, no: "Exactly? Only a sample was asked." },
          { text: "All voters like parks.", bin: 1, no: "All is far too much for any sample." },
          {
            text: "The true share is likely near 56%.",
            bin: 0,
            no: "Likely, and near. That is fair.",
          },
        ],
        why: "Likely and plausible are fair. Exactly, all and certainly are not.",
      },
    ],
  },
  {
    id: "m-samples-and-margin-of-error-reach",
    title: "Range and reach",
    steps: [
      {
        do: "choose",
        say: "A sample speaks only for **the group it came from**.",
        text: "400 voters in Pine City were chosen at random.",
        ask: "Whom does the result tell you about?",
        options: [
          "All voters in the state",
          "All voters in Pine City",
          "Only the 400 who were asked",
        ],
        right: 1,
        no: [
          "No one outside Pine City could be chosen.",
          null,
          "They were chosen at random, so they do speak for the city's voters.",
        ],
        why: "They were drawn from Pine City's voters, so it reaches them, and no one else.",
      },
      {
        do: "fill",
        say: "To estimate a count, multiply the rate by the **whole group**.",
        text: "18% of 250 students asked walk to class. Of all 3,000, that is about $0.18 \\cdot 3000 =$ []",
        at: {},
        tiles: ["$45$", "$540$", "$2460$"],
        right: 1,
        no: ["That is 18% of the 250 who were asked.", null, "Those are the ones who do not walk."],
        why: "The rate comes from the sample. The count comes from all 3,000.",
      },
      {
        do: "choose",
        say: "**Volunteers** are not a random sample.",
        text: "A website asks its visitors to vote, and 9,000 people do.",
        ask: "Would asking 90,000 fix it?",
        options: [
          "Yes, more people is always better",
          "No, it is still only those who chose to vote",
        ],
        right: 1,
        no: ["More of the same people is still the same people.", null],
        why: "A bigger random sample has a smaller margin. A bigger crowd of volunteers is still a crowd of volunteers.",
      },
    ],
  },
];

export default parts;
