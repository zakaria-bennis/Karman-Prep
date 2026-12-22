// Grammar 2: Commas with and, but, so.
import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "g2-join",
    title: "A comma plus and, but or so joins two full sentences",
    steps: [
      {
        do: "fill",
        say: "A comma is weak. **And, but** and **so** give it strength.",
        ask: "Join these two into one sentence.",
        text: "The rain stopped[] we went outside.",
        tiles: [",", ", and", ""],
        right: 1,
        no: [
          "A comma alone is too weak to join two full sentences.",
          null,
          "With nothing between them, the two run together.",
        ],
        why: "The comma and the word do the job together.",
      },
      {
        do: "fill",
        say: "Pick the word by its meaning. **But** turns. **So** gives a result.",
        text: "The map was sixty years old[] every road on it was still right.",
        tiles: [", so", ", but"],
        right: 1,
        no: ["So gives a result. Being old does not make a map right.", null],
        why: "You expect an old map to be wrong. This one was not, so the sentence turns.",
      },
      {
        do: "place",
        say: "The comma goes **before** the joining word.",
        ask: "Drag it in.",
        mark: ",",
        text: "The band played its last song^ but nobody left the hall.",
        no: "The comma goes just before the joining word.",
        why: "First sentence, comma, but, second sentence.",
      },
    ],
  },
  {
    id: "g2-alone",
    title: "A comma alone never joins two sentences",
    steps: [
      {
        do: "tap",
        say: "Two sentences with only a comma between them make a **comma splice**.",
        ask: "Tap the comma that is too weak for its job.",
        text: "After lunch, the team studied the {map,} the storm was close.",
        then: "fix",
        fix: "map;",
        no: "Look for the comma with a full sentence on each side.",
        why: "The team studied the map. The storm was close. A semicolon can hold them. A comma cannot.",
      },
      {
        do: "fill",
        say: "Two of these fix it.",
        ask: "Find both.",
        text: "The museum was free on Sundays[] lines went around the block.",
        tiles: [",", ", so", ", then", ";"],
        right: [1, 3],
        more: "That works. There is one more.",
        no: [
          "That is the comma splice itself.",
          null,
          "Then is not a joining word, so the comma is still alone.",
          null,
        ],
        why: "A semicolon is strong enough. So is a comma with a joining word.",
      },
    ],
  },
  {
    id: "g2-half",
    title: "No comma when the second half has no subject",
    steps: [
      {
        do: "sort",
        say: "Now look at what comes **after** the joining word.",
        ask: "Does it have a subject of its own?",
        bins: ["Has a subject", "Has none"],
        cards: [
          {
            text: "and she opened the door",
            bin: 0,
            no: "Who opened it? She did. That is a subject.",
          },
          { text: "and opened the door", bin: 1, no: "Who opened it? These words do not say." },
          {
            text: "but the lock was broken",
            bin: 0,
            no: "What was broken? The lock. That is a subject.",
          },
          {
            text: "but could not find the key",
            bin: 1,
            no: "Who could not? These words do not say.",
          },
          {
            text: "so they waited outside",
            bin: 0,
            no: "Who waited? They did. That is a subject.",
          },
        ],
        why: "With its own subject, the second half is a full sentence. Without one, it is not.",
      },
      {
        do: "fill",
        say: "No subject in the second half means **no comma**.",
        text: "The fox crossed the yard[] and slipped under the fence.",
        tiles: [",", ""],
        right: 1,
        no: [
          "Who slipped under the fence? The fox again. The second half has no subject of its own.",
          null,
        ],
        why: "One fox did both things, so it is all one sentence.",
      },
      {
        do: "fill",
        say: "Now the second half is about someone else.",
        text: "The fox crossed the yard[] and the dog began to bark.",
        tiles: [",", ""],
        right: 0,
        no: [
          null,
          "The dog is a new subject, so the second half is a full sentence. It needs the comma.",
        ],
        why: "The fox crossed. The dog barked. Two full sentences, so the comma comes back.",
      },
    ],
  },
];

export default parts;
