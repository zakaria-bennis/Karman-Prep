import type { Lesson } from "../types";

// The method is the founder's own (2026-12-25): marks on both sides, then where the transition stands, then
// the meaning. Moving the transition is a way to read a sentence, never how the sentence should be written.
const ASK =
  "Which choice completes the text so that it conforms to the conventions of Standard English?";

const lesson: Lesson = {
  id: "rw-transition-placement",
  tests:
    "Deciding whether a transition such as however or though belongs to the sentence before the mark or to the sentence after the mark.",
  spot: "All four choices have the same words, one of the words is a transition, and only the marks around the transition change.",
  idea: [
    "A **transition**, such as however, though or for example, belongs to one sentence. In choices like these, a transition needs a mark on both sides, and the two marks show which sentence that is.",
    "A comma before and a period, semicolon or colon after: the transition **ends its own sentence**. A period, semicolon or colon before and a comma after: the transition **starts the next sentence**.",
    "A comma on both sides: the transition is an **extra**. Take the transition out, and one complete sentence must be left.",
    "One exception: after a colon, though with no mark after the word can mean **although**. Then though opens a clause with its own subject and main verb, and a complete sentence follows that clause.",
  ],
  rules: [
    ", however; ends its own sentence",
    "; however, starts the next sentence",
    ", however, can be taken out",
  ],
  figure: {
    kind: "sentence",
    parts: [
      { text: "Riders did not complain", role: "main" },
      { text: "however", role: "extra" },
      { text: "they filled every seat.", role: "main" },
    ],
    joints: [
      { after: 0, mark: ",", ok: true },
      { after: 1, mark: ";", ok: true },
    ],
  },
  strategy: {
    name: "Find its sentence",
    steps: [
      "Look at both sides of the transition. Cross out a choice with a mark on only one side.",
      "The transition ends a sentence? Move the transition to the front of that sentence and read.",
      "The transition starts a sentence? Read on.",
      "Two commas? Take the transition out. One complete sentence must be left.",
      "Pick the choice where the transition fits the sentence before.",
    ],
  },
  examples: [
    {
      title: "Ends its sentence",
      passage:
        "The first trains on the new line were slow and often late. Riders did not ______ they filled every seat from the opening day.",
      problem: ASK,
      choices: [
        "complain; however,",
        "complain, however;",
        "complain, however,",
        "complain however,",
      ],
      right: 1,
      steps: [
        {
          say: "Look at both sides of however. The last choice has no mark before however, so cross out that choice.",
        },
        {
          say: "Two commas: take however out. Two complete sentences are left with only a comma between them, a **comma splice**. Cross out that choice too.",
        },
        {
          say: "Semicolon before however: read on. However, they filled every seat. Full seats do not turn against riders who did not complain, so however does not fit there.",
        },
        {
          say: "Semicolon after however: move however to the front. However, riders did not complain. That sentence turns against the slow, late trains, so however fits.",
        },
      ],
      answer: "complain, however;",
      checkIn: {
        text: ASK,
        passage:
          "The hikers had packed for a week of cold rain. The weather was ______ the sun shone every day.",
        choices: ["kind though;", "kind; though,", "kind, though,", "kind, though;"],
        right: 3,
        why: "Move though to the front: though, the weather was kind. That sentence turns against the week of cold rain, so though belongs there. With the semicolon before though, the sunny days would have to turn against the kind weather, and they do not. Two commas leave a comma splice, the **Two full sentences** trap. The first choice has the **One bare side** trap.",
        twin: {
          text: ASK,
          passage:
            "The critics called the play dull and far too long. Audiences ______ every show sold out for two months.",
          choices: [
            "disagreed, however;",
            "disagreed, however,",
            "disagreed; however,",
            "disagreed however;",
          ],
          right: 0,
          why: "Move however to the front: however, audiences disagreed. That sentence turns against the critics. With the semicolon before however, the sold-out shows would have to turn against disagreeing with the critics, and sold-out shows do not. Two commas leave a comma splice, the **Two full sentences** trap. The last choice has the **One bare side** trap.",
        },
      },
    },
    {
      title: "Starts the next",
      passage:
        "The school garden sits behind the gym. The garden is no bigger than a ______ the plants give forty families fresh vegetables all summer.",
      problem: ASK,
      choices: [
        "classroom however;",
        "classroom, however;",
        "classroom, however,",
        "classroom; however,",
      ],
      right: 3,
      steps: [
        {
          say: "Look at both sides of however. The first choice has no mark before however, so cross out that choice.",
        },
        {
          say: "Two commas: take however out. Two complete sentences are left with only a comma between them, a comma splice.",
        },
        {
          say: "Semicolon after however: move however to the front. However, the garden is no bigger than a classroom. The sentence before only says where the garden is, so there is nothing to turn against.",
        },
        {
          say: "Semicolon before however: read on. However, the plants give forty families fresh vegetables. So much food turns against so small a garden, and however fits.",
        },
      ],
      answer: "classroom; however,",
      checkIn: {
        text: ASK,
        passage:
          "Maya's grandfather never learned to read ______ he could play any song after hearing the song once.",
        choices: ["music, however;", "music; however,", "music, however,", "music however;"],
        right: 1,
        why: "However starts the next sentence: however, he could play any song. Playing any song turns against never learning to read music. With the semicolon after however, the sentence about reading music would have to turn against an earlier sentence, and there is none. Two commas leave a comma splice, the **Two full sentences** trap. The last choice has the **One bare side** trap.",
        twin: {
          text: ASK,
          passage:
            "A blue whale weighs more than twenty ______ its main food is a shrimp-like animal shorter than a finger.",
          choices: [
            "elephants, however,",
            "elephants, however;",
            "elephants; however,",
            "elephants however;",
          ],
          right: 2,
          why: "However starts the next sentence: however, its main food is a tiny animal. So small a meal turns against so large a whale. No sentence stands before the one about weight, so however cannot turn that sentence against anything. Two commas leave a comma splice, the **Two full sentences** trap. The last choice has the **One bare side** trap.",
        },
      },
    },
    {
      title: "Take it out",
      passage:
        "The new bridge was supposed to open in the spring. Heavy ______ delayed the work until the end of August.",
      problem: ASK,
      choices: ["rain, however,", "rain; however,", "rain, however;", "rain however,"],
      right: 0,
      steps: [
        { say: "Look at both sides of however. The last choice has no mark before however." },
        {
          say: "Look at what a semicolon would leave alone: Heavy rain. Those two words have no main verb, so no semicolon goes before or after however.",
        },
        {
          say: "Two commas: take however out. Heavy rain delayed the work until the end of August. **One complete sentence** is left, so the two commas work.",
        },
        { say: "The meaning fits too: the delay turns against the plan to open in the spring." },
      ],
      answer: "rain, however,",
      tryFrom: 2,
      checkIn: {
        text: ASK,
        passage:
          "Most of the shops on Center Street close early on Sunday. The ______ stays open until midnight.",
        choices: ["bakery; however,", "bakery, however;", "bakery, however,", "bakery however,"],
        right: 2,
        why: "Take however out: the bakery stays open until midnight. One complete sentence is left, so two commas are right. A semicolon would leave the words the bakery alone, with no main verb. The last choice has the **One bare side** trap.",
        twin: {
          text: ASK,
          passage:
            "Many animals sleep in ways that seem strange to people. A ______ rests only half of its brain at a time.",
          choices: [
            "dolphin; for example,",
            "dolphin, for example,",
            "dolphin for example,",
            "dolphin, for example;",
          ],
          right: 1,
          why: "Take for example out: a dolphin rests only half of its brain at a time. One complete sentence is left, so two commas are right. A semicolon would leave the words a dolphin alone, with no main verb. The third choice has the **One bare side** trap.",
        },
      },
    },
  ],
  traps: [
    {
      name: "One bare side",
      text: "A mark on only one side of the transition. In choices like these, a transition needs a mark on both sides.",
    },
    {
      name: "Two full sentences",
      text: "Two commas around the transition look safe. Take the transition out: if two complete sentences are left with only a comma between them, the choice is a comma splice.",
    },
    {
      name: "Semicolon by habit",
      text: "Putting the semicolon before however every time. When however belongs to the sentence before the semicolon, the semicolon comes after however.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Say the transition first",
    steps: [
      "When a transition stands at the end of a sentence, say the transition first and then the sentence.",
      "Listen to the sentence before. Does the transition connect the two the right way?",
      "Yes: the transition belongs there. No: try the transition with the next sentence.",
      "Moving the transition is only a way to hear the meaning. The transition stays where the choice prints the word.",
    ],
  },
  check: {
    passage:
      "The sign on the door says that the kitchen closes at nine. The cook rarely goes home on ______ most nights, she serves the last bowl of soup after ten.",
    text: ASK,
    choices: ["time, though,", "time; though,", "time, though;", "time though;"],
    right: 2,
    why: "Move though to the front: though, the cook rarely goes home on time. That sentence turns against the sign on the door, so though belongs there and the semicolon comes after though. With the semicolon before though, soup after ten would have to turn against a cook who goes home late, and late soup does not. Two commas leave a comma splice. The last choice has no mark before though.",
  },
  quiz: [
    {
      passage:
        "The desert looks empty at ______ hundreds of animals come out once the sun goes down.",
      text: ASK,
      choices: ["noon, however;", "noon; however,", "noon, however,", "noon however,"],
      right: 1,
      why: "However starts the next sentence: however, hundreds of animals come out. The animals turn against the empty look of the desert. With the semicolon after however, the sentence about noon would have to turn against an earlier sentence, and there is none. Two commas leave a comma splice, the Two full sentences trap. The last choice has no mark before however.",
      subject: "reading",
    },
    {
      passage:
        "The street outside the stadium is loud on game days. Last Saturday, the street was ______ the team was playing in another city.",
      text: "Sam is testing the choice **quiet, however;** with the semicolon after however. How should Sam read that choice?",
      choices: [
        "As wrong, because a semicolon always comes before however.",
        "With however at the front of the words after the semicolon.",
        "With however taken out, because a comma stands before however.",
        "With however at the front of the sentence about last Saturday.",
      ],
      right: 3,
      why: "The semicolon comes after however, so however ends the sentence about last Saturday. Read that sentence with however in front: however, last Saturday, the street was quiet. The quiet street turns against the loud game days, so the choice fits. A semicolon does not always come before however: that is the Semicolon by habit trap. The words after the semicolon are the next sentence. However is taken out only when a comma stands on both sides.",
      subject: "reading",
    },
    {
      passage:
        "Most of the orchestra practiced at home that winter. The two ______ met in an empty warehouse every night.",
      text: ASK,
      choices: [
        "drummers, however,",
        "drummers, however;",
        "drummers; however,",
        "drummers however,",
      ],
      right: 0,
      why: "Take however out: the two drummers met in an empty warehouse every night. One complete sentence is left, so two commas are right. A semicolon on either side would leave the words the two drummers alone, with no main verb. The last choice has no mark before however, the One bare side trap.",
      subject: "reading",
    },
    {
      passage:
        "The recipe for the bread looks difficult. Every step is ______ beginners finish the bread in an hour.",
      text: ASK,
      choices: [
        "simple. Though, even",
        "simple, though, even",
        "simple, though. Even",
        "simple though, even",
      ],
      right: 2,
      why: "Move though to the front: though, every step is simple. That sentence turns against the difficult look of the recipe, so though belongs there and the period comes after though. In the first choice, beginners who finish in an hour would have to turn against simple steps, and they do not. Two commas leave a comma splice. The last choice has no mark before though.",
      subject: "reading",
    },
    {
      passage:
        "One desert beetle finds water in a place with almost no ______ the ground stays dry, the beetle catches fog on its back and drinks the drops.",
      text: ASK,
      choices: ["rain: though", "rain, though,", "rain; though,", "rain, though;"],
      right: 0,
      why: "This is the exception. Put although in the place of though: although the ground stays dry, the beetle catches fog on its back. The words up to the comma have a subject, the ground, and a main verb, stays, and a complete sentence follows. So though means although and needs no mark after the word, and the colon introduces the explanation. In the other three choices, the ground stays dry and the beetle catches fog are two complete sentences with only a comma between them.",
      subject: "reading",
    },
  ],
};

export default lesson;
