import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-transitions-adding-on-kinds",
    title: "Four ways to go the same way",
    steps: [
      {
        do: "fill",
        say: "**Similarly** needs two separate things that do the same.",
        text: "Ants leave a trail of scent for others to follow. [] bees dance to show the way to food.",
        tiles: ["For example,", "Similarly,", "In other words,"],
        right: 1,
        no: [
          "Bees are not a kind of ant, so they are no example.",
          null,
          "Bees and ants are two things. This does not say the same thing again.",
        ],
        why: "Two animals, one habit: each shows the others where to go.",
      },
      {
        do: "fill",
        say: "**In other words** says the same idea again.",
        text: "The two results never differed by more than a hair. [] they were almost the same.",
        tiles: ["In other words,", "For instance,", "Likewise,"],
        right: 0,
        no: [
          null,
          "It is not one case of the idea. It is the whole idea again.",
          "Likewise needs a second thing. This is still about the same two results.",
        ],
        why: "Never differed by more than a hair, almost the same. One idea, said twice.",
      },
      {
        do: "choose",
        say: "If two choices mean the **same thing**, neither can be the one right answer.",
        ask: "Which two cancel each other out?",
        options: ["Moreover and Furthermore", "Moreover and Therefore", "Instead and Finally"],
        right: 0,
        no: [
          null,
          "Moreover adds. Therefore gives a result.",
          "Instead swaps one thing for another. Finally comes last.",
        ],
        why: "Both mean one more point. Cross them both out and look at what is left.",
      },
    ],
  },
];

export default parts;
