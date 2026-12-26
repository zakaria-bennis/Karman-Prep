import type { Lesson } from "../types";

const NOTES = "While researching a topic, a student has taken these notes:";
const ASK =
  "Which choice most effectively uses relevant information from the notes to accomplish this goal?";

const lesson: Lesson = {
  id: "rw-notes-writing-for-a-goal",
  spot: "A list of notes, then a question that starts with The student wants to and names a goal.",
  rules: [
    "Emphasize X: X is the main point",
    "Generalize: a broad claim about a group",
    "Give an example: one specific case",
    "Introduce: say what it is first",
  ],
  figure: {
    kind: "notes",
    goal: "Emphasize how far the Arctic tern travels each year.",
    notes: [
      "The Arctic tern is a small seabird.",
      "It weighs about 100 grams.",
      "It flies from the Arctic to Antarctica and back every year.",
      "The round trip is about 70,000 kilometers.",
      "It eats mostly small fish.",
    ],
    pick: [2, 3],
  },
  strategy: {
    name: "Goal first, notes last",
    steps: [
      "Read the goal and mark its verb: emphasize, explain, introduce, generalize.",
      "Predict what the right sentence must say.",
      "Test each choice: does it do that job on its own?",
      "Check the notes only to confirm a fact the goal needs.",
    ],
  },
  tries: [
    {
      text: "The student wants to emphasize how fast a hummingbird's heart can beat. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken these notes:\n· The ruby-throated hummingbird weighs about as much as a penny.\n· Its heart can beat over 1,000 times a minute while it flies.\n· It drinks nectar from tube-shaped flowers.\n· It spends winters in Central America.",
      choices: [
        "The ruby-throated hummingbird drinks nectar and spends winters in Central America.",
        "The ruby-throated hummingbird, which weighs about as much as a penny, drinks nectar from tube-shaped flowers.",
        "Weighing about as much as a penny, the ruby-throated hummingbird spends its winters in Central America.",
        "While it flies, a ruby-throated hummingbird's heart can beat over 1,000 times a minute.",
      ],
      right: 3,
      why: "Only the last choice is about the heartbeat, which is the goal. The others are true and come from the notes, but they are about food, weight or winter, the **True but off goal** trap.",
      twin: {
        text: "The student wants to emphasize how long a Greenland shark can live. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken these notes:\n· The Greenland shark lives in cold, deep Arctic waters.\n· It swims at less than 2 miles per hour.\n· Scientists estimate that some live for more than 250 years.\n· It can grow over 20 feet long.",
        choices: [
          "Scientists estimate that some Greenland sharks live for more than 250 years.",
          "The Greenland shark swims at less than 2 miles per hour in cold, deep Arctic waters.",
          "The Greenland shark can grow over 20 feet long.",
          "A slow swimmer, the Greenland shark can grow over 20 feet long.",
        ],
        right: 0,
        why: "The goal is how long the shark lives, and only the first choice gives its life span. The other choices are true, but they are about speed and size, the **True but off goal** trap.",
      },
    },
    {
      text: "The student wants to make a generalization about how some plants spread their seeds. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken these notes:\n· Some plants spread their seeds far from the parent plant.\n· Dandelion seeds float away on the wind.\n· Burdock seeds hook onto animal fur.\n· Coconuts can float across the ocean to new beaches.",
      choices: [
        "Dandelion seeds float away on the wind.",
        "Burdock seeds hook onto fur, while coconuts float across the ocean.",
        "Some plants, such as dandelions, burdock and coconut palms, spread their seeds far from the parent plant.",
        "Coconuts can float across the ocean and land on new beaches.",
      ],
      right: 2,
      why: "A generalization speaks about plants in general, with the examples as support. The other choices each describe one or two plants, the **Wrong level** trap: they are too specific for the goal.",
      twin: {
        text: "The student wants to make a generalization about how some animals use tools. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken these notes:\n· Some animals use objects as tools.\n· Sea otters crack open shellfish with rocks.\n· Chimpanzees fish for termites with sticks.\n· Some crows bend twigs into hooks to pull out insects.",
        choices: [
          "Sea otters crack open shellfish by hitting them with rocks.",
          "Chimpanzees use sticks, while crows bend twigs into hooks.",
          "Some crows bend twigs into hooks to pull insects out of holes.",
          "Some animals, including sea otters, chimpanzees and crows, use objects as tools.",
        ],
        right: 3,
        why: "Only the last choice makes a general claim about animals, with three examples behind it. The others describe one or two animals, the **Wrong level** trap.",
      },
    },
  ],
  traps: [
    {
      name: "True but off goal",
      text: "Every fact in the choice is in the notes, but the sentence does a different job. Accurate is not enough; it must match the goal.",
    },
    {
      name: "Buried point",
      text: "The fact the goal asks you to emphasize sits in a side clause, such as one starting with which, while the main clause says something else.",
    },
    {
      name: "Wrong level",
      text: "One or two examples when the goal asks for a generalization, or a broad claim when the goal asks for one example.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Cover the notes",
    steps: [
      "Read the goal, then cover the notes with your hand or scrap paper.",
      "Read each choice and ask: would this sentence do the job for a reader who never saw the notes?",
      "Keep the one that does. Look at the notes only if two choices still seem to work.",
    ],
  },
  quiz: [
    {
      passage: `${NOTES}\n· Some plants spread their seeds by wind.\n· A dandelion seed floats on a tuft of fine hairs.\n· A maple seed spins like a helicopter blade as it falls.\n· A milkweed seed drifts on silky threads.`,
      text: `The student wants to make a generalization about seeds that travel by wind. ${ASK}`,
      choices: [
        "A maple seed spins like a helicopter blade as it falls from the tree.",
        "A dandelion seed floats on fine hairs, and a milkweed seed drifts on silky threads.",
        "A milkweed seed drifts away from its plant on silky threads.",
        "Some plants, such as the dandelion, maple and milkweed, have seeds shaped to ride the wind.",
      ],
      right: 3,
      why: "The goal is a generalization, so the sentence must make a broad claim about a group. Only the choice saying some plants have seeds shaped to ride the wind does that, with three plants named as members of the group. The tempting choice pairs the dandelion and the milkweed, but two cases side by side are still specific: the **Wrong level** trap. The maple choice and the milkweed choice each give just one example.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n· The town of Millbrook opened its first public library in 1921.\n· The library began with 300 donated books.\n· Today it holds more than 60,000 books.\n· It also lends tools, seeds and telescopes.`,
      text: "The student wants to emphasize how much the library's collection has grown. Before reading the choices, what should you do first?",
      choices: [
        "Read all the notes and decide which fact is the most interesting.",
        "Mark the goal's verb, emphasize, and the point that follows it.",
        "Look for the choice that uses the most facts from the notes.",
        "Check each choice against the notes to see whether its facts are accurate.",
      ],
      right: 1,
      why: "Start with the goal. Mark the verb emphasize and the point after it, how much the collection has grown. Now you can predict a sentence built on 300 books then and more than 60,000 now. Reading the notes first, the tempting move, pulls you toward True but off goal choices, such as one about tools and telescopes. Choosing the most facts rewards length, not the goal. Checking facts comes last, since nearly every choice is accurate.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n· The Lin River Bridge crosses the Lin River.\n· It is 400 meters long.\n· Workers finished it in just 9 months.\n· Similar bridges usually take about 2 years to build.`,
      text: "The student wants to emphasize how quickly the bridge was built. Maya chose this sentence: The Lin River Bridge, which was finished in just 9 months, is 400 meters long. Why is her choice not the best answer?",
      choices: [
        "It uses a fact that does not appear in the notes.",
        "It should also say that the bridge crosses the Lin River.",
        "It puts the fast building in a side clause, so its main point is the length.",
        "It gives one example when the goal asks for a generalization.",
      ],
      right: 2,
      why: "The goal says emphasize speed, so speed must be the main point. In Maya's sentence the 9 months sits in a which clause, and the main clause says the bridge is 400 meters long: the **Buried point** trap. A better sentence says workers finished it in 9 months, far faster than the usual 2 years. Every fact she used is in the notes. Naming the river would not help the goal, and the goal asks for emphasis, not a generalization.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n· Some sea animals make their own light.\n· The anglerfish dangles a glowing lure to attract prey.\n· Some squid glow on their undersides to blend in with light from above.\n· Some deep-sea shrimp spit out glowing clouds to confuse attackers.`,
      text: `The student wants to give one example of a sea animal that uses its light to hunt. ${ASK}`,
      choices: [
        "The anglerfish dangles a glowing lure that draws its prey close.",
        "Some sea animals make their own light, which helps them hunt, hide or escape.",
        "Some squid glow on their undersides, blending in with light from above.",
        "Some deep-sea shrimp spit out glowing clouds to confuse attackers.",
      ],
      right: 0,
      why: "The goal asks for one example, and the example must be about hunting. The anglerfish uses its glowing lure to draw in prey, so that choice fits. The tempting broad sentence about sea animals that hunt, hide or escape is a generalization, not one case: the **Wrong level** trap. The squid uses light to hide, and the shrimp uses it to escape. Both are single examples, but they are the **True but off goal** trap.",
      subject: "reading",
    },
    {
      passage: `${NOTES}\n· The Svalbard Global Seed Vault is in Norway, far north of the Arctic Circle.\n· It stores seeds of crops from around the world.\n· It was dug deep into a frozen mountain.\n· The frozen rock keeps the seeds cold even if the power fails.\n· Stored copies can help farmers replace crops lost to war or disaster.`,
      text: `The student wants to explain why the vault was built inside a frozen mountain. ${ASK}`,
      choices: [
        "The Svalbard Global Seed Vault, far north of the Arctic Circle in Norway, stores seeds of crops from around the world.",
        "Because frozen rock keeps seeds cold even if the power fails, the Svalbard vault was dug deep into a frozen mountain.",
        "The Svalbard vault was dug deep into a frozen mountain, and it stores seeds of crops from around the world.",
        "Seed copies stored in the Svalbard vault can help farmers replace crops lost to war or disaster.",
      ],
      right: 1,
      why: "The goal asks why the vault sits inside a frozen mountain, so the sentence must give a reason for that choice. Only the sentence starting with because frozen rock keeps seeds cold links the reason to the mountain. The tempting choice about replacing lost crops is the **True but off goal** trap: it explains why the vault exists, not why it is in a mountain. The choice joining the mountain and the seeds gives no reason. The location choice never mentions the mountain.",
      subject: "reading",
    },
  ],
};

export default lesson;
