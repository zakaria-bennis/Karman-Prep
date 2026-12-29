import type { Lesson } from "../types";

const ASK =
  "Which choice most effectively uses relevant information from the notes to accomplish this goal?";

const lesson: Lesson = {
  id: "rw-notes-similarities-and-differences",
  spot: "A list of notes, then a goal such as emphasize a similarity or emphasize a difference, and the question asks which choice best uses the notes to do it.",
  rules: [
    "Goal first, notes last",
    "Name both things",
    "Both, like = alike. While, unlike = differ",
  ],
  figure: {
    kind: "notes",
    goal: "Emphasize a difference between the animals' snouts.",
    notes: [
      "Alligators have wide, U-shaped snouts.",
      "Crocodiles have narrow, V-shaped snouts.",
      "Both are reptiles that hunt in water.",
      "Alligators live mostly in fresh water.",
    ],
    pick: [0, 1],
  },
  strategy: {
    name: "Goal first",
    steps: [
      "Read the goal. Mark the two things and the word similarity or difference.",
      "Go to the choices before the notes.",
      "Keep only the choices that name both things and join them the right way.",
      "Use the notes only to break a tie or check a fact.",
    ],
  },
  tries: [
    {
      text: "The student wants to emphasize a similarity between owls and hawks. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken the following notes:\n• Owls and hawks are both birds of prey.\n• Both catch small animals with their sharp talons.\n• Owls hunt mostly at night.\n• Hawks hunt mostly during the day.\n• Some owls can turn their heads about 270 degrees.",
      choices: [
        "Owls and hawks are both birds of prey that catch small animals with sharp talons.",
        "Owls hunt mostly at night, while hawks hunt mostly during the day.",
        "Some owls can turn their heads about 270 degrees.",
        "Owls, some of which can turn their heads about 270 degrees, hunt mostly at night.",
      ],
      right: 0,
      why: "The goal is a similarity, so the answer must say what both birds share: both are birds of prey that catch animals with talons. The night-and-day choice is true but shows a difference, and the last two tell only about owls, the **One-sided** trap.",
      twin: {
        text: "The student wants to emphasize a similarity between bees and butterflies. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken the following notes:\n• Bees and butterflies both visit flowers to drink nectar.\n• Both carry pollen from one flower to another.\n• Bees live together in large groups.\n• Most butterflies live alone.\n• A butterfly tastes with its feet.",
        choices: [
          "Bees live together in large groups, while most butterflies live alone.",
          "A butterfly tastes with its feet.",
          "Bees, which live in large groups, visit flowers to drink nectar.",
          "Bees and butterflies both drink nectar from flowers and carry pollen from one flower to another.",
        ],
        right: 3,
        why: "Only the last choice names what both insects do: drink nectar and carry pollen. The first choice is a difference, not a similarity, and the other two tell about only one insect, the **One-sided** trap.",
      },
    },
    {
      text: "The student wants to emphasize a difference in the animals' skin. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
      passage:
        "While researching a topic, a student has taken the following notes:\n• Frogs and toads are both amphibians.\n• Both lay their eggs in water.\n• Frogs have smooth, wet skin.\n• Toads have dry, bumpy skin.\n• Toads usually walk, while frogs usually hop.",
      choices: [
        "Frogs and toads are both amphibians that lay their eggs in water.",
        "Frogs have smooth, wet skin, but toads have dry, bumpy skin.",
        "Toads have dry, bumpy skin.",
        "Toads usually walk, while frogs usually hop.",
      ],
      right: 1,
      why: "The goal is a difference in skin, so the answer must describe both skins side by side. The walking-and-hopping choice is a difference, but not in skin, and the choice about toads alone is the **One-sided** trap.",
      twin: {
        text: "The student wants to emphasize a difference in how the two guitars make their sound louder. Which choice most effectively uses relevant information from the notes to accomplish this goal?",
        passage:
          "While researching a topic, a student has taken the following notes:\n• Acoustic and electric guitars both usually have six strings.\n• Both are played by plucking or strumming.\n• An acoustic guitar's hollow body makes its sound louder.\n• An electric guitar needs an amplifier to be heard well.\n• Electric guitars were first sold in the 1930s.",
        choices: [
          "Acoustic and electric guitars both usually have six strings and are played by plucking or strumming.",
          "An electric guitar needs an amplifier to be heard well.",
          "Electric guitars were first sold in the 1930s.",
          "An acoustic guitar's hollow body makes its sound louder, while an electric guitar needs an amplifier.",
        ],
        right: 3,
        why: "The goal compares how each guitar gets louder, so the answer needs both: the hollow body and the amplifier. The amplifier choice tells about only one guitar, the **One-sided** trap, and the first choice is a similarity.",
      },
    },
  ],
  traps: [
    {
      name: "One-sided",
      text: "The choice gives true facts about only one of the two things. Without both, there is nothing to compare.",
    },
    {
      name: "Wrong link",
      text: "The choice states a similarity when the goal asks for a difference, or the reverse. Check the link word against the goal.",
    },
    {
      name: "Most notes",
      text: "The longest choice packs in many facts but misses the goal. Using more notes earns nothing.",
    },
  ],
  tip: {
    kind: "reading",
    title: "Circle the link word",
    steps: [
      "In each choice, find the link word: both, also or like for a similarity; while, whereas, unlike, or a comparing word such as longer than for a difference.",
      "Check that the choice names both things from the goal.",
      "Ignore how many notes a choice uses. Only the goal counts.",
    ],
  },
  quiz: [
    {
      passage:
        "While researching a topic, a student has taken the following notes:\n• Cumulus and stratus clouds are both made of tiny water droplets.\n• Cumulus clouds are puffy and heaped, like cotton.\n• Stratus clouds form flat, gray layers.\n• Stratus clouds sometimes bring light drizzle.",
      text: `The student wants to emphasize a difference in the shapes of the two kinds of clouds. ${ASK}`,
      choices: [
        "Cumulus and stratus clouds are both made of tiny water droplets.",
        "Stratus clouds form flat, gray layers and sometimes bring light drizzle.",
        "Cumulus clouds are puffy and heaped, while stratus clouds form flat, gray layers.",
        "Stratus clouds, unlike cumulus clouds, sometimes bring light drizzle.",
      ],
      right: 2,
      why: "Goal first: a difference in shape. Only the while choice names both clouds and contrasts puffy heaps with flat layers. Both made of water droplets is the Wrong link. Flat layers and drizzle describes stratus clouds only, so it is the **One-sided** trap. The drizzle choice is a difference, but in weather, not shape, and the notes never say cumulus clouds lack drizzle.",
      subject: "reading",
    },
    {
      passage:
        "While researching a topic, a student has taken the following notes:\n• Tennis and badminton are both played with rackets over a net.\n• A tennis ball may bounce once before a player hits it.\n• A badminton shuttlecock must be hit before it touches the ground.\n• Badminton shuttlecocks are made with feathers or plastic.",
      text: "The student wants to emphasize a similarity between tennis and badminton. What should the student do first?",
      choices: [
        "Read every note closely and rank the notes by importance",
        "Read the goal and mark the two things it names and the word similarity",
        "Start with the longest choice, since it uses the most notes",
        "Pick the note with the most detail about one of the sports",
      ],
      right: 1,
      why: "Goal first: mark tennis, badminton and similarity, and the right choice will be the one that says both are played with rackets over a net. Ranking every note wastes time, since the notes matter only for checking facts. Starting with the longest choice falls for Most notes. A detailed note about one sport leads to One-sided.",
      subject: "reading",
    },
    {
      passage:
        "While researching a topic, a student has taken the following notes:\n• The Nile flows north into the Mediterranean Sea.\n• The Amazon flows east into the Atlantic Ocean.\n• The Amazon carries more water than any other river.\n• Both are among the longest rivers in the world.",
      text: "The student wants to emphasize a similarity between the Nile and the Amazon. A student chose this sentence: The Amazon, which carries more water than any other river, flows east into the Atlantic Ocean, while the Nile flows north into the Mediterranean Sea. Why is this choice wrong?",
      choices: [
        "It uses facts that are not in the notes.",
        "It describes only one of the two rivers.",
        "It names both rivers but leaves out where they flow.",
        "It states a difference, though the goal asks for a similarity.",
      ],
      right: 3,
      why: "The sentence uses the most notes, but while sets up a difference, so it falls for Most notes and the Wrong link. The goal needs a shared point: both are among the longest rivers in the world. Every fact in it is from the notes. It names both rivers, so it is not One-sided. It does say where each river flows.",
      subject: "reading",
    },
    {
      passage:
        "While researching a topic, a student has taken the following notes:\n• Blue whales are the largest animals on Earth.\n• Sperm whales are much smaller than blue whales.\n• Blue whales eat tiny shrimp-like animals called krill.\n• Sperm whales hunt squid in deep water.\n• Both whales are mammals that breathe air.",
      text: `The student wants to emphasize a difference in what the two whales eat. ${ASK}`,
      choices: [
        "Blue whales eat tiny krill, while sperm whales hunt squid in deep water.",
        "Blue whales are the largest animals on Earth, while sperm whales are much smaller.",
        "Blue whales and sperm whales are both mammals that breathe air.",
        "Sperm whales hunt squid in deep water.",
      ],
      right: 0,
      why: "The goal names a difference in diet, so the choice must name both whales and contrast their food: krill versus squid. The size choice is the look-alike. It has the right link and both whales, but it compares size, not diet. Both breathing air is the Wrong link. Sperm whales hunting squid is the **One-sided** trap.",
      subject: "reading",
    },
    {
      passage:
        "While researching a topic, a student has taken the following notes:\n• The Hubble Space Telescope was launched in 1990.\n• The James Webb Space Telescope was launched in 2021.\n• Hubble observes mainly visible and ultraviolet light.\n• Webb observes mainly infrared light.\n• Both telescopes study distant galaxies from space.",
      text: `The student wants to emphasize a similarity between the two telescopes. ${ASK}`,
      choices: [
        "Hubble, launched in 1990, observes mainly visible and ultraviolet light, while Webb, launched in 2021, observes mainly infrared light.",
        "Webb, which was launched in 2021, observes mainly infrared light.",
        "Although they were launched 31 years apart, Hubble and Webb both study distant galaxies from space.",
        "Hubble was launched in 1990, more than 30 years before Webb.",
      ],
      right: 2,
      why: "The goal is a similarity. Only one choice names both telescopes and ends on a shared point: both study distant galaxies from space. Its opening, 31 years apart, is true, since 2021 minus 1990 is 31. The long while choice uses the Most notes but states differences. The Webb choice is the **One-sided** trap. More than 30 years before Webb is a difference, the Wrong link.",
      subject: "reading",
    },
  ],
};

export default lesson;
