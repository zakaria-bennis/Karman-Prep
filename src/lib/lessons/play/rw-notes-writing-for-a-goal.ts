import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-notes-writing-for-a-goal-goal",
    title: "The goal decides, not the notes",
    steps: [
      {
        do: "tap",
        say: "Skip the notes. Go straight to **the goal**.",
        ask: "Tap the words that say what the sentence must do.",
        text: "The student wants to / {emphasize how short a time a dragon fruit flower is open.} / Which choice uses the notes / to do this?",
        no: "Which piece tells you what the sentence has to be about?",
        why: "How short a time it is open. Nothing else counts, however true it is.",
      },
      {
        do: "sort",
        say: "Every one of these is **true**. That is not enough.",
        ask: "Does it say how short a time the flower is open?",
        bins: ["Yes", "No"],
        cards: [
          {
            text: "Each flower lasts only one night.",
            bin: 0,
            no: "Only one night: that is how short it is.",
          },
          { text: "Bats carry its pollen.", bin: 1, no: "True, but it says nothing about time." },
          {
            text: "It grows on a climbing cactus.",
            bin: 1,
            no: "True, but it says nothing about time.",
          },
          {
            text: "By morning, the flower is finished.",
            bin: 0,
            no: "Finished by morning: that is how short it is.",
          },
        ],
        why: "The wrong choices are true too. They just do another job.",
      },
    ],
  },
  {
    id: "rw-notes-writing-for-a-goal-verb",
    title: "Goal first, notes last",
    steps: [
      {
        do: "choose",
        say: "To **generalize** is to say something about a whole group.",
        ask: "Which one makes a generalization about animals in winter?",
        options: [
          "The pika dries grass in piles among the rocks.",
          "Many animals store food to get through the winter.",
          "The red squirrel hides pine cones.",
        ],
        right: 1,
        no: [
          "That is one animal. A generalization is about many.",
          null,
          "That is one animal. A generalization is about many.",
        ],
        why: "Many animals: a claim about the group, not about one of them.",
      },
      {
        do: "choose",
        say: "What you **emphasize** has to be the main point, not a side remark.",
        ask: "Which one emphasizes that the bridge was built in a single week?",
        options: [
          "The bridge, which took a week to build, is painted red.",
          "The whole bridge was built in only one week.",
          "The bridge is painted red and crosses the river.",
        ],
        right: 1,
        no: [
          "The week is tucked away between commas. The point is that it is red.",
          null,
          "It never says how long the building took.",
        ],
        why: "Only one week is what the sentence is about.",
      },
    ],
  },
];

export default parts;
