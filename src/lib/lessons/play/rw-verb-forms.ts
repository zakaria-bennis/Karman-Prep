import type { Part } from "../steps";

const parts: Part[] = [
  {
    id: "rw-verb-forms-main",
    title: "Every sentence needs a main verb",
    steps: [
      {
        do: "sort",
        say: "An **-ing** word or a **to** word cannot be the main verb.",
        ask: "Is it a whole sentence?",
        bins: ["Whole", "Not whole"],
        cards: [
          { text: "The dog barks.", bin: 0, no: "The dog does something: barks. It is whole." },
          {
            text: "The dog barking.",
            bin: 1,
            no: "The dog barking... did what? It is not finished.",
          },
          {
            text: "The dog to bark.",
            bin: 1,
            no: "To bark is not something the dog does here. It is not finished.",
          },
          { text: "The dog barked.", bin: 0, no: "The dog did something: barked. It is whole." },
        ],
        why: "Barks and barked can stand as the verb. Barking and to bark cannot.",
      },
      {
        do: "fill",
        say: "Find the subject. Does it have its verb yet?",
        text: "The glass sculpture in the front hall [] blue light across the floor.",
        tiles: ["casting", "casts", "to cast"],
        right: 1,
        no: [
          "The sculpture casting light... and then? It still has no verb.",
          null,
          "The sculpture to cast light... and then? It still has no verb.",
        ],
        why: "The sculpture casts. Now the sentence has its verb.",
      },
    ],
  },
  {
    id: "rw-verb-forms-find",
    title: "Find the main verb",
    steps: [
      {
        do: "tap",
        say: "A long phrase in the middle can **hide** that the verb is missing.",
        ask: "Tap the middle part to lift it out.",
        text: "The bridge / {, made by two brothers from old ship timber,} / still carries trucks.",
        then: "lift",
        no: "That is the subject or its verb. Lift out what stands between them.",
        why: "The bridge still carries trucks. Made was never its main verb.",
      },
      {
        do: "fill",
        say: "Already has a main verb? Then the opening part only **describes**.",
        text: "[] by two hikers, the cave paintings show horses and deer.",
        tiles: ["They were discovered", "Discovered", "Discovering"],
        right: 1,
        no: [
          "That is a full sentence, and a comma cannot join it to another one.",
          null,
          "The paintings did not discover anything. They were found.",
        ],
        why: "The paintings show is the main part. Discovered only tells you more about them.",
      },
      {
        do: "fill",
        say: "A describing form can also come right after a **noun**, with no comma.",
        text: "The museum bought a letter [] in 1804.",
        tiles: ["was written", "written", "wrote"],
        right: 1,
        no: [
          "Bought is the main verb. A second one has nothing to join it.",
          null,
          "The letter did not write. Someone wrote the letter.",
        ],
        why: "The museum bought is the main part. Written in 1804 only describes the letter.",
      },
      {
        do: "fill",
        say: "The same test, once more.",
        text: "The volunteers, [] since dawn, finally sat down.",
        tiles: ["worked", "working", "they worked"],
        right: 1,
        no: [
          "Then they would have two verbs, worked and sat, with nothing to join them.",
          null,
          "That is a full sentence inside another one.",
        ],
        why: "The volunteers finally sat down. That is the main verb, so the middle only describes.",
      },
    ],
  },
];

export default parts;
