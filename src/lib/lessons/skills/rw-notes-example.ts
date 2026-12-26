import type { Lesson } from "../types";

const NOTES = "While researching a topic, a student has taken the following notes:";
const ASK =
  "Which choice most effectively uses relevant information from the notes to accomplish this goal?";

const lesson: Lesson = {
  id: "rw-notes-example",
  spot: "A list of notes, then a goal that asks for an example, a generalization, a claim or a quotation.",
  rules: [
    "Example = one named case + the proof",
    "Generalization = a group, true of every note",
    "Support = a fact that fits the claim",
    "Refute = a fact against the claim",
  ],
  figure: {
    kind: "notes",
    goal: "Provide an example of an animal that carries its young.",
    notes: [
      "Many animals carry their young from place to place.",
      "Alligators live in rivers and swamps.",
      "A mother alligator carries her babies to the water in her mouth.",
      "An adult alligator has about 80 teeth.",
    ],
    pick: [2],
  },
  strategy: {
    name: "One case or many",
    steps: [
      "Read the goal: does the goal ask for one case, a whole group, or a claim?",
      "Example: look for a name, and for the fact that makes the named case fit.",
      "Generalization: look for a sentence about the group that no note goes against.",
      "Claim: look for the fact or quotation that supports or refutes that exact claim.",
    ],
  },
  tries: [
    {
      text: `The student wants to provide an example of a kinetic sculpture. ${ASK}`,
      passage: `${NOTES}\n\n• A kinetic sculpture is a sculpture with parts that move.\n\n• Some kinetic sculptures are moved by wind, and others by motors.\n\n• <i>Long Reed</i> is a sculpture by Hana Morel.\n\n• Forty steel rods on <i>Long Reed</i> sway in the wind.\n\n• <i>Long Reed</i> stands in a park in Denver.`,
      choices: [
        "A kinetic sculpture is a sculpture with parts that move.",
        "Hana Morel's sculpture <i>Long Reed</i> stands in a park in Denver.",
        "While some kinetic sculptures are moved by wind, others are moved by motors.",
        "Hana Morel's <i>Long Reed</i>, whose forty steel rods sway in the wind, is a kinetic sculpture.",
      ],
      right: 3,
      why: "An example needs a named case and the proof. <i>Long Reed</i> is the name, and rods that sway in the wind are parts that move. The Denver choice names the sculpture without the moving parts, the **Name without proof** trap. The definition and the sentence about wind and motors name no sculpture at all, the **Wrong level** trap.",
      twin: {
        text: `The student wants to provide an example of a pop-up shop. ${ASK}`,
        passage: `${NOTES}\n\n• A pop-up shop is a store that opens for only a short time.\n\n• Pop-up shops often use empty buildings.\n\n• In 2023, baker Omar Diallo sold bread in an empty bank in Toledo.\n\n• Diallo's store was open for six weeks.\n\n• Diallo's best seller was a rye loaf.`,
        choices: [
          "Baker Omar Diallo's bread store, open for only six weeks in 2023, was a pop-up shop.",
          "Pop-up shops, which open for only a short time, often use empty buildings.",
          "In 2023, baker Omar Diallo sold bread, including a rye loaf, in Toledo.",
          "A store that opens for only a short time is called a pop-up shop.",
        ],
        right: 0,
        why: "A pop-up shop opens for only a short time, so the example needs a named store and its short life: Diallo's store, six weeks. The rye loaf choice names Diallo but not the six weeks, the **Name without proof** trap. The other two choices are about pop-up shops in general, the **Wrong level** trap.",
      },
    },
    {
      text: `The student wants to make a generalization about free bus passes. ${ASK}`,
      passage: `${NOTES}\n\n• Three cities gave free bus passes to everyone under 25.\n\n• In Lindale, the number of bus riders rose by 30 percent.\n\n• In Harmon, the number of bus riders stayed about the same.\n\n• In Oak Bay, the number of bus riders rose by 4 percent.`,
      choices: [
        "Free bus passes always bring many new riders to a city's buses.",
        "In Lindale, free bus passes raised the number of riders by 30 percent.",
        "Free bus passes can have very different effects on the number of riders.",
        "The number of riders rose by 30 percent in Lindale but only by 4 percent in Oak Bay.",
      ],
      right: 2,
      why: "A generalization speaks about free bus passes in general and has to fit all three cities. Very different effects fits a 30 percent rise, a 4 percent rise and no change. Always bring many new riders is broad too, but Harmon goes against that sentence, the **One note against** trap. The Lindale choice and the choice with two cities stay with single cases, the **Wrong level** trap.",
      twin: {
        text: `The student wants to make a generalization about how long songs take to write. ${ASK}`,
        passage: `${NOTES}\n\n• Dee Marlow wrote three songs for one album.\n\n• Marlow wrote “Blue Kite” in ten minutes.\n\n• She worked on “Harbor Road” for two years.\n\n• She finished “Nina's Waltz” in a week.`,
        choices: [
          "Marlow worked on “Harbor Road” for two years.",
          "The time a song takes to write can range from minutes to years.",
          "A good song usually takes years to write.",
          "“Blue Kite” took ten minutes to write, while “Nina's Waltz” took a week.",
        ],
        right: 1,
        why: "Minutes to years is about songs in general and fits all three songs. Usually takes years is broad too, but “Blue Kite” and “Nina's Waltz” go against that sentence, the **One note against** trap. The other two choices name single songs, the **Wrong level** trap.",
      },
    },
    {
      text: `The student wants to challenge the popular claim about a goldfish's memory. ${ASK}`,
      passage: `${NOTES}\n\n• A popular claim says that a goldfish's memory lasts only a few seconds.\n\n• Lea Ortiz fed goldfish beside a red tube every day for three weeks.\n\n• Ortiz then took the tube away for two months.\n\n• When the tube came back, most of the goldfish swam straight to the tube.`,
      choices: [
        "According to a popular claim, a goldfish's memory lasts only a few seconds.",
        "Most of Ortiz's goldfish swam straight to a red tube they had not seen for two months, so a goldfish's memory can last far longer than a few seconds.",
        "Lea Ortiz fed goldfish beside a red tube every day for three weeks and then took the tube away.",
        "Goldfish that are fed beside a red tube every day swim to the tube within a few seconds.",
      ],
      right: 1,
      why: "The claim says a few seconds, so the challenge needs a goldfish that remembers for longer. Two months does that, and the sentence says so. The first choice only repeats the claim. The third choice tells what Ortiz did but not what the fish remembered. The last choice borrows a few seconds from the claim and uses the words for swimming speed, which the notes never give.",
      twin: {
        text: `The student wants to challenge the belief that elementary schools have stopped teaching handwriting. ${ASK}`,
        passage: `${NOTES}\n\n• Many people believe that elementary schools have stopped teaching handwriting.\n\n• In 2023, researchers surveyed 200 elementary schools.\n\n• At 168 of the schools, students have a handwriting lesson every week.\n\n• Some of the schools use tablets for the lessons.`,
        choices: [
          "Many people believe that elementary schools have stopped teaching handwriting.",
          "In 2023, researchers surveyed 200 elementary schools about their lessons.",
          "Some elementary schools now use tablets in class instead of paper.",
          "Of 200 elementary schools surveyed in 2023, 168 still teach handwriting every week.",
        ],
        right: 3,
        why: "The belief says that schools have stopped, so the challenge needs schools that still teach handwriting: 168 of 200, every week. The first choice only repeats the belief. The survey choice gives no result. The tablet choice never mentions handwriting, and the notes do not say that tablets replaced paper.",
      },
    },
  ],
  traps: [
    {
      name: "Wrong level",
      text: "A sentence about a whole group when the goal asks for an example, or one or two cases when the goal asks for a generalization.",
    },
    {
      name: "Name without proof",
      text: "The choice names a case but leaves out the fact that makes the case an example. A sculpture in a park is not yet a sculpture that moves.",
    },
    {
      name: "One note against",
      text: "The choice sounds like a generalization, but one note goes against the sentence. Test words such as always, all and usually against each note.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Name or group?",
    steps: [
      "Look at the subject of each choice: one name, or a group such as many plants?",
      "Cross out every choice of the wrong kind.",
      "For an example, look for the proof. For a generalization, test the sentence against each note.",
    ],
  },
  quiz: [
    {
      passage: `${NOTES}\n\n• Some plants spread their seeds by wind.\n\n• A dandelion seed floats on a tuft of fine hairs.\n\n• A maple seed spins like a helicopter blade as it falls.\n\n• A milkweed seed drifts on silky threads.`,
      text: `The student wants to make a generalization about seeds that travel by wind. ${ASK}`,
      choices: [
        "A maple seed spins like a helicopter blade as it falls from the tree.",
        "A dandelion seed floats on fine hairs, and a milkweed seed drifts on silky threads.",
        "A milkweed seed drifts away from its plant on silky threads.",
        "Some plants, such as the dandelion, maple and milkweed, have seeds shaped to ride the wind.",
      ],
      right: 3,
      why: "The goal is a generalization, so the sentence must speak about a group. Only the choice about some plants does that, with three plants named as members of the group. The tempting choice pairs the dandelion and the milkweed, but two cases side by side are still single cases: the **Wrong level** trap. The maple choice and the milkweed choice each give one example.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n• Some sea animals make their own light.\n\n• The anglerfish dangles a glowing lure to attract prey.\n\n• Some squid glow on their undersides to blend in with light from above.\n\n• Some deep-sea shrimp spit out glowing clouds to confuse attackers.`,
      text: `The student wants to give an example of a sea animal that uses its light to hunt. ${ASK}`,
      choices: [
        "The anglerfish dangles a glowing lure that draws its prey close.",
        "Some sea animals make their own light, which helps them hunt, hide or escape.",
        "Some squid glow on their undersides, blending in with light from above.",
        "Some deep-sea shrimp spit out glowing clouds to confuse attackers.",
      ],
      right: 0,
      why: "The goal asks for one animal that hunts with its light. The anglerfish is named, and the lure that draws prey close is the proof. The broad sentence about sea animals that hunt, hide or escape is a generalization: the **Wrong level** trap. The squid uses light to hide, and the shrimp uses light to escape. Both are named, but neither one hunts with its light: the **Name without proof** trap.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n• Many inventions began as mistakes.\n\n• In 1968, chemist Spencer Silver was trying to make a very strong glue.\n\n• Silver made a weak glue that could be peeled off again.\n\n• The weak glue was later used on sticky notes.`,
      text: "The student wants to make and support a generalization about inventions. Before reading the choices, what should the student look for?",
      choices: [
        "A sentence with as many of the notes as possible.",
        "A sentence that tells only the story of Silver's glue.",
        "A sentence that says something about inventions in general and backs that up with a case.",
        "A sentence that says many inventions began as mistakes, with no case named.",
      ],
      right: 2,
      why: "Make and support means two parts: a statement about inventions in general, and a case that backs the statement up, such as Silver's glue. Silver's story alone has the case without the general statement. Many inventions began as mistakes has the general statement without the case. Using many notes is not the goal.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n• Mirela Stan directed eleven films between 1961 and 1989.\n\n• Critic Paul Orban claims that silence matters more than speech in Stan's films.\n\n• Orban: “Her first film was shot in a single month.”\n\n• Orban: “Her characters say the least when they feel the most.”`,
      text: `The student wants to use a quotation to support Orban's claim about silence in Stan's films. ${ASK}`,
      choices: [
        "Critic Paul Orban claims that silence matters more than speech in the eleven films that Mirela Stan directed.",
        "Silence matters more than speech in Stan's films, whose characters, Orban writes, “say the least when they feel the most.”",
        "Orban writes that Stan's first film “was shot in a single month.”",
        "Mirela Stan, who directed eleven films between 1961 and 1989, is admired by critic Paul Orban.",
      ],
      right: 1,
      why: "The goal needs a quotation, and the quoted words must be about silence. Characters who say the least when they feel the most fit the claim exactly. The sentence about the eleven films that Stan directed states the claim without a quotation. The words about a single month are a quotation, but the time of filming has nothing to do with silence. The sentence about Orban admiring Stan has no quotation and never mentions silence.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n\n• Architect Sana Idris reuses parts of old buildings in her new ones.\n\n• Idris designed the Weir Street Library, which opened in 2020.\n\n• The library's floor is made of boards from an old school gym.\n\n• Idris has won three national prizes.`,
      text: `The student wants to give an example of how Idris reuses parts of old buildings. ${ASK}`,
      choices: [
        "Idris reuses parts of old buildings in many of her designs, including the Weir Street Library.",
        "The Weir Street Library, designed by Idris, opened in 2020.",
        "Sana Idris, an architect who reuses parts of old buildings, has won three national prizes.",
        "For the floor of the Weir Street Library, Idris used boards from an old school gym.",
      ],
      right: 3,
      why: "An example of how has to show the reuse: boards from an old gym became the library's floor. The choice about many of her designs is tempting because the library is named, but the sentence only repeats the goal and never says which old part was used: the **Name without proof** trap. The opening date and the prizes say nothing about how Idris reuses old parts.",
      subject: "reading",
    },
  ],
};

export default lesson;
