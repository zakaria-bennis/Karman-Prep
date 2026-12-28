import type { Lesson } from "../types";

const ASK =
  "Which choice completes the text so that it conforms to the conventions of Standard English?";

const lesson: Lesson = {
  id: "rw-sentence-boundaries",
  spot: "The choices are the same words with a different mark at one spot: a period, a semicolon, a colon, a comma, a comma plus and, or no mark at all. Sometimes the choice is between a period and a question mark.",
  rules: [
    "Period or semicolon: Full. Full.",
    "Colon: Full: full that explains.",
    "Comma plus and, but or so",
    "Never a comma alone",
  ],
  figure: {
    kind: "sentence",
    parts: [
      { text: "The tide went out at noon", role: "main" },
      { text: "the children searched the rocks for crabs.", role: "main" },
    ],
    joints: [{ after: 0, mark: ";", ok: true }],
  },
  strategy: {
    name: "Test each side",
    steps: [
      "See what changes across the choices: here, the mark.",
      "Cover the mark and read each side alone.",
      "Both sides full: use a period, a semicolon, or a comma plus and, but or so. A colon works when the second side explains the first.",
      "One side not full: no period or semicolon there.",
    ],
  },
  tries: [
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "The bakery on Main Street sells out of bread by ______ the owner plans to hire a second baker so the shelves stay full all day.",
      choices: ["noon,", "noon", "noon, then", "noon;"],
      right: 3,
      why: "Both sides are full sentences, so they need a semicolon (or a period) between them. A comma alone is the **Comma splice** trap, and then is not a joining word, so a comma before it is still a splice, the **Adverb splice** trap.",
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The library added a new reading room last ______ it already fills up with students every afternoon.",
        choices: ["spring;", "spring,", "spring", "spring, also"],
        right: 0,
        why: '"The library added a new reading room last spring" and "it already fills up with students every afternoon" are both full sentences, so a semicolon joins them. A comma alone is the **Comma splice** trap, and also is not a joining word, so a comma before also is still a splice, the **Adverb splice** trap.',
      },
    },
    {
      text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
      passage:
        "After weeks of practice in the school gym, the dancers finally stepped onto the stage for their first ______ a moment none of them would forget.",
      choices: ["performance;", "performance,", "performance.", "performance, it was"],
      right: 1,
      why: '"A moment none of them would forget" is not a full sentence: it has no verb of its own. It describes the performance, so a comma joins it to the sentence. A semicolon or a period would leave it standing alone as a fragment, the **Pause trap**.',
      twin: {
        text: "Which choice completes the text so that it conforms to the conventions of Standard English?",
        passage:
          "The team's bus rolled into town late on Friday ______ hours after the game was supposed to begin.",
        choices: ["night.", "night;", "night, it was", "night,"],
        right: 3,
        why: '"Hours after the game was supposed to begin" has no subject and verb of its own, so it cannot stand alone. A comma attaches it to the sentence. A period or semicolon would cut it off as a fragment, the **Pause trap**, and adding "it was" makes a comma splice.',
      },
    },
  ],
  traps: [
    {
      name: "Comma splice",
      text: "A comma alone between two full sentences. It looks fine because the sentences are related, but a comma is too weak to join them.",
    },
    {
      name: "Adverb splice",
      text: "Words such as then, also and therefore do not join sentences. When one of them starts the second of two full sentences, a period or a semicolon goes before the word.",
    },
    {
      name: "Pause trap",
      text: "Putting a comma where you would pause when reading aloud. Pauses are not rules; test whether each side can stand alone instead.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Read it as two",
    steps: [
      "Put your finger on the mark and read the left side as if it ended there.",
      "Then read the right side as if it started a new sentence.",
      "If both sound complete, you need a period, a semicolon, or a comma plus and, but or so.",
      "Words such as then and also do not count as joining words.",
    ],
  },
  quiz: [
    {
      passage:
        "The town's oldest building is the stone mill beside the ______ a three-story structure built by early settlers who used the river's current to grind their grain.",
      text: ASK,
      choices: ["river,", "river;", "river.", "river, it is"],
      right: 0,
      why: "Test each side. The town's oldest building is the stone mill beside the river can stand alone. The right side, a three-story structure built by early settlers, has no main verb, so it cannot. One side is short, so the comma fits. The semicolon and the period both treat the phrase as a full sentence and leave a fragment. Adding it is makes two full sentences, so the comma becomes a Comma splice.",
      subject: "reading",
    },
    {
      passage:
        "In the desert, rain may not fall for months at a ______ when a storm finally arrives, seeds that have waited in the dry soil can sprout within days.",
      text: "The choices differ only in the mark after time. Before you choose, what should you do first?",
      choices: [
        "Read the text in your head and put a comma wherever you would pause.",
        "Cover the mark and test whether each side could stand alone.",
        "Pick the choice with a semicolon, since semicolons are tested often.",
        "Pick the shortest choice, since short answers are usually right.",
      ],
      right: 1,
      why: "Once you see that only the mark changes, cover it and test each side. Here, rain may not fall for months at a time can stand alone, and so can when a storm finally arrives, seeds can sprout within days, so a period or semicolon belongs there. Adding a comma wherever you pause is the Pause trap. A semicolon is right only when both sides are full. Length is no guide to grammar.",
      subject: "reading",
    },
    {
      passage:
        "Some sea turtles swim for thirty years before they return to the beach where they hatched. Biologists have long wondered ______",
      text: ASK,
      choices: [
        "how do the turtles find the beach?",
        "how the turtles find the beach?",
        "how do the turtles find the beach.",
        "how the turtles find the beach.",
      ],
      right: 3,
      why: "The main part is Biologists have long wondered. Those words tell you something and ask you nothing, so the sentence ends with a period. Inside a sentence that tells, the subject comes before the verb: how the turtles find the beach. The order how do the turtles find belongs to a direct question, so both choices with do are wrong. How the turtles find the beach with a question mark has the right order and the wrong mark.",
      subject: "reading",
    },
    {
      passage:
        "The night guard finally learned why the museum's alarm rang every evening at ______ a moth kept flying past the motion sensor.",
      text: ASK,
      choices: ["nine,", "nine:", "nine, then", "nine"],
      right: 1,
      why: "Test each side. The night guard finally learned why the alarm rang can stand alone, and so can a moth kept flying past the motion sensor. The second sentence gives the reason the guard learned, so a colon fits between the two. The comma alone is a Comma splice. Then is not a joining word, so the comma before then is an **Adverb splice**. With no mark, the two sentences run together.",
      subject: "reading",
    },
    {
      passage:
        "Built in the 1500s, the stone walls that circle the old city stretch for nearly ______ walking the full loop on top of them takes most visitors about two hours.",
      text: ASK,
      choices: ["5 kilometers, therefore,", "5 kilometers", "5 kilometers;", "5 kilometers,"],
      right: 2,
      why: "Test each side. The left side opens with Built in the 1500s, but it still has a subject, walls, and a main verb, stretch, so it can stand alone. The right side, walking the full loop takes most visitors about two hours, has its own subject and verb too. Two full sentences need a strong joint, so the semicolon fits. The comma alone is a Comma splice, therefore between commas is an Adverb splice, and no mark makes a run-on.",
      subject: "reading",
    },
  ],
};

export default lesson;
