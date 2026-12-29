import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-evidence-from-research-link",
    title: "Name the link: more of this, more of that",
    steps: [
      {
        do: "choose",
        say: "Turn the idea into a **link** between two things.",
        text: "Scientists think that one species of minnow grows faster in warmer water.",
        ask: "What is the link?",
        options: [
          "Warmer water, faster growth",
          "Bigger lake, more minnows",
          "Faster growth, warmer water",
        ],
        right: 0,
        no: [
          null,
          "The lake's size is not part of the idea.",
          "That is backward. The fish do not heat the water.",
        ],
        why: "Warmer, faster. Now you know what to look for.",
      },
      {
        do: "sort",
        say: "**Support** fits the idea. **Weaken** means that growth does not change, or changes the opposite way.",
        text: "The idea: warmer water, faster growth.",
        ask: "What does each finding do?",
        bins: ["Supports", "Weakens"],
        cards: [
          {
            text: "Minnows in warm tanks grew faster.",
            bin: 0,
            no: "Warmer and faster, just as they thought.",
          },
          {
            text: "Minnows grew the same in warm and cool tanks.",
            bin: 1,
            no: "The water changed and the growth did not.",
          },
          {
            text: "Minnows in cool tanks stayed smaller.",
            bin: 0,
            no: "Cooler and slower is the same link, seen from the other side.",
          },
          {
            text: "Minnows in cool tanks grew faster.",
            bin: 1,
            no: "That is the opposite of what they thought.",
          },
        ],
        why: "Move one, and watch the other. That is the whole test.",
      },
    ],
  },
  {
    id: "rw-evidence-from-research-test",
    title: "Same group, same two things",
    steps: [
      {
        do: "choose",
        say: "A finding about **something else** proves nothing here.",
        ask: "Which one supports the idea about this species of minnow?",
        options: [
          "A species of trout grew faster in warm water.",
          "The lake has grown warmer over twenty years.",
          "In warm tanks, these minnows grew faster than in cool ones.",
        ],
        right: 2,
        no: [
          "That is a trout. The idea is about one minnow.",
          "That is warm water, but it says nothing about growth.",
          null,
        ],
        why: "The same fish, the same water, the same growth.",
      },
      {
        do: "tap",
        say: "Always check the job: **support**, or weaken?",
        ask: "Tap the word that tells you.",
        text: "Which finding, / if true, / would most directly / {weaken} / the psychologist's hypothesis?",
        no: "One word says whether to help the idea or hurt it.",
        why: "Weaken. A finding that fits the idea perfectly is now a wrong answer.",
      },
    ],
  },
  {
    id: "rw-evidence-from-research-explain",
    title: "When the finding has to explain a surprise",
    steps: [
      {
        do: "tap",
        say: "Some questions ask which finding would **explain** a surprising result.",
        ask: "Tap the surprise.",
        text: "A lake was closed to fishing for ten years. / Scientists expected the number of trout to grow. / {At the end of the ten years, the lake held fewer trout than before.}",
        no: "Which line goes against what the scientists expected?",
        why: "No fishing, and still fewer trout. The right finding has to explain how both can be true.",
      },
      {
        do: "choose",
        say: "Read each finding, then ask: is the result **still surprising**?",
        text: "A lake was closed to fishing for ten years, but at the end the lake held fewer trout than before.",
        ask: "Which finding would explain the result?",
        options: [
          "Trout in the lake can live for more than ten years.",
          "Other lakes in the region stayed open to fishing.",
          "A larger fish that eats trout spread through the lake in those years.",
        ],
        right: 2,
        no: [
          "Long lives would leave more trout in the lake, so the result is even more surprising.",
          "What happened in other lakes does not explain the loss in this one.",
          null,
        ],
        why: "The trout were safe from people, but not from the larger fish. Nothing is surprising now.",
      },
    ],
  },
  {
    id: "rw-evidence-from-research-claim",
    title: "When the claim is not a link",
    steps: [
      {
        do: "choose",
        say: "Some claims name no cause. Ask what you would **expect to find** if the claim were true.",
        text: "A historian claims that the stone towers on an island were built to watch for ships.",
        ask: "What would you expect to find if the claim is true?",
        options: [
          "The towers are built from local stone.",
          "The towers have a clear view of the sea.",
          "The towers are older than the houses.",
        ],
        right: 1,
        no: [
          "Any building can be made from local stone. That says nothing about ships.",
          null,
          "The age does not tell you what the towers were for.",
        ],
        why: "A lookout has to see the ships. That finding fits this claim and not just any claim.",
      },
      {
        do: "choose",
        say: "**Every** and **all** leave no room for an exception.",
        text: "A biologist claims that every frog in one valley belongs to the same species.",
        ask: "Which finding would weaken the claim?",
        options: [
          "The valley has fewer frogs than it had ten years ago.",
          "Frogs in the next valley belong to another species.",
          "Two of the frogs caught in the valley belong to another species.",
        ],
        right: 2,
        no: [
          "The number of frogs is not in the claim.",
          "The claim is only about this valley.",
          null,
        ],
        why: "Every frog means no exceptions, so two frogs are enough to weaken the claim.",
      },
    ],
  },
];

export default parts;
